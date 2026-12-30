import { randomBytes } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import type { Server as HttpsServer } from 'node:https';
import { existsSync, readFileSync } from 'node:fs';

import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import * as session from 'express-session';
import socketio from 'socket.io';
import cookieParser from 'cookie-parser';

import { Adapter, type AdapterOptions, commonTools, EXIT_CODES } from '@iobroker/adapter-core'; // Get common adapter utils
import { WebServer, createOAuth2Server, type OAuth2Model } from '@iobroker/webserver';
import type { SocketIoOptions, SocketSettings, Store } from '@iobroker/socket-classes';
import { SocketIO } from '@iobroker/socketio-server';

import type { SocketIoAdapterConfig } from './types';
import { parseLoginOrigins } from './lib/loginOrigins';

type Server = HttpServer | HttpsServer;

/** Smallest accepted ping value in ms, so that a too small value does not cause permanent reconnects */
const MIN_PING_MS = 1000;

/**
 * Convert a ping setting into milliseconds, the same way as `@iobroker/socketio-server` does for web
 *
 * @param value the setting, as number or numeric string
 * @param defaultValue used if the setting is empty or invalid
 */
function toPingMs(value: number | string | undefined, defaultValue: number): number {
    const ms = parseInt(value as string, 10);
    return Number.isFinite(ms) && ms > 0 ? Math.max(ms, MIN_PING_MS) : defaultValue;
}

export class SocketIoAdapter extends Adapter {
    declare public config: SocketIoAdapterConfig;
    private server: {
        server: null | Server;
        io: null | SocketIO;
        app: Express | null;
    } = {
        server: null,
        io: null,
        app: null,
    };
    private readonly socketIoFile: string;
    private store: Store | null = null;
    private secret = 'Zgfr56gFe87jJOM';
    /** Pages on other servers that get an access token after the login */
    private loginOrigins: string[] = [];
    private certificates: ioBroker.Certificates | undefined;
    /** Model of the OAuth2 server, only with authentication */
    private oauth2Model: OAuth2Model | null = null;

    public constructor(options: Partial<AdapterOptions> = {}) {
        super({
            ...options,
            name: 'socketio',
            unload: callback => this.onUnload(callback),
            message: obj => this.onMessage(obj),
            stateChange: (id, state) => {
                this.server?.io?.publishAll('stateChange', id, state);
            },
            ready: () => this.main(),
            objectChange: (id: string, obj: ioBroker.Object | null | undefined): void => {
                this.server?.io?.publishAll('objectChange', id, obj);
            },
            fileChange: (id: string, fileName: string, size: number | null): void => {
                this.server?.io?.publishFileAll(id, fileName, size);
            },
        });

        this.socketIoFile = readFileSync(require.resolve('@iobroker/socketio-server/socket.io.js')).toString('utf-8');

        this.on('log', (obj: ioBroker.LogMessage): void => this.server?.io?.sendLog(obj));
    }

    onUnload(callback: () => void): void {
        try {
            void this.setState('info.connected', '', true);
            void this.setState('info.connection', false, true);
            this.log.info(`terminating http${this.config.secure ? 's' : ''} server on port ${this.config.port}`);
            this.server.io?.close();
            this.server.server?.close();
        } catch {
            // ignore
        }
        callback();
    }

    onMessage(obj: ioBroker.Message): void {
        if (obj?.command !== 'im') {
            // if not instance message
            return;
        }

        // to make messages shorter, we code the answer as:
        // m - message type
        // s - socket ID
        // d - data
        this.server?.io?.publishInstanceMessageAll(obj.from, obj.message.m, obj.message.s, obj.message.d);
    }

    /**
     * Check the user and the password from the URL or from basic authentication.
     *
     * Uses the check of the OAuth2 server, so wrong passwords are counted together with the login page, and a
     * user with two-factor authentication cannot log in with the password alone.
     *
     * @param username name or ID of the user
     * @param password the password
     * @returns the user without `system.user.`, or null if the login failed
     */
    private async checkLogin(username: string, password: string): Promise<string | null> {
        if (!this.oauth2Model) {
            return null;
        }
        try {
            const result = await this.oauth2Model.checkLogin(username, password);
            return 'error' in result ? null : result.user;
        } catch (error) {
            this.log.error(`Cannot check the password of "${username}": ${error as Error}`);
            return null;
        }
    }

    detectUser = (req: Request, res: Response, next: NextFunction): void => {
        if (this.config.auth) {
            // Try to extract user name from query or access token
            if (req.query?.user && req.query.pass) {
                // Check user and password
                void this.checkLogin(req.query.user as string, req.query.pass as string).then(loggedIn => {
                    if (loggedIn) {
                        req.user = `system.user.${loggedIn}`;
                    }
                    next();
                });
                return;
            } else if (req.query?.token || req.headers.authorization?.startsWith('Bearer ')) {
                const accessToken = (req.query?.token as string) || req.headers.authorization?.split(' ')[1];
                void this.getSession(`a:${accessToken}`, obj => {
                    if (obj?.user) {
                        req.user = obj.user.startsWith(`system.adapter.`) ? obj.user : `system.adapter.${obj.user}`;
                    }
                    next();
                });
                return;
            } else if (req.headers.cookie) {
                const accessTokenCookie = req.headers.cookie.split(';').find(c => c.trim().startsWith('access_token='));
                if (accessTokenCookie) {
                    const token = accessTokenCookie.trim().split('=')[1];
                    if (token) {
                        void this.getSession(`a:${token}`, obj => {
                            if (obj?.user) {
                                req.user = obj.user.startsWith(`system.adapter.`)
                                    ? obj.user
                                    : `system.adapter.${obj.user}`;
                            }
                            next();
                        });
                        return;
                    }
                }
            } else if (req.headers.authorization?.startsWith('Basic ')) {
                const parts = Buffer.from(req.headers.authorization.split(' ')[1], 'base64')
                    .toString('utf8')
                    .split(':');
                const user = parts.shift();
                const pass = parts.join(':');
                if (user && pass) {
                    void this.checkLogin(user, pass).then(loggedIn => {
                        if (loggedIn) {
                            req.user = `system.user.${loggedIn}`;
                        }
                        next();
                    });
                    return;
                }
            }
        } else {
            req.user = this.config.defaultUser || 'system.user.admin';
        }
        next();
    };

    serveStaticFile = (req: Request, res: Response, next: NextFunction): void => {
        const url = req.url.split('?')[0];

        if (this.config.auth && (!url || url === '/' || url === '/index.html')) {
            if (!req.user || url.includes('..')) {
                res.setHeader('Content-Type', 'text/html');
                res.send(readFileSync(`${__dirname}/../public/index.html`));
                return;
            }

            if (existsSync(`${__dirname}/../example/index.html`)) {
                res.setHeader('Content-Type', 'text/html');
                res.send(readFileSync(`${__dirname}/../example/index.html`));
                return;
            }
        } else if (!url.includes('..')) {
            if (existsSync(`${__dirname}/../example${url === '/' ? '/index.html' : url}`)) {
                res.setHeader('Content-Type', url === '/' || url.endsWith('.html') ? 'text/html' : 'text/javascript');
                res.send(readFileSync(`${__dirname}/../example${url === '/' ? '/index.html' : url}`));
                return;
            }
        }

        // Special case for "example" file
        if (url === '/name') {
            // User can ask server if authentication enabled
            res.setHeader('Content-Type', 'text/plain');
            res.send(this.namespace);
        } else if (url === '/auth') {
            // User can ask server if authentication enabled
            res.setHeader('Content-Type', 'application/json');
            res.json(
                // the login page needs the allowed addresses
                this.config.auth ? { auth: true, loginOrigins: this.loginOrigins } : { auth: this.config.auth },
            );
        } else if (this.config.auth && (!url || url === '/' || url === '/login.html' || url === '/login')) {
            res.setHeader('Content-Type', 'text/html');
            res.send(readFileSync(`${__dirname}/../public/index.html`));
        } else if (url === '/manifest.json') {
            res.setHeader('Content-Type', 'application/json');
            res.send(readFileSync(`${__dirname}/../public/manifest.json`));
        } else if (url === '/favicon.ico') {
            res.setHeader('Content-Type', 'image/x-icon');
            res.send(readFileSync(`${__dirname}/../public/favicon.ico`));
        } else if (url?.includes('socket.io.js')) {
            res.setHeader('Content-Type', 'application/javascript');
            res.send(this.socketIoFile);
        } else {
            next();
        }
    };

    initWebServer(): void {
        this.config.port = parseInt(this.config.port as string, 10) || 0;

        if (this.config.port) {
            if (this.config.secure && !this.certificates) {
                this.log.error('SSL is enabled but no certificates found');
                this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
                return;
            }

            this.config.ttl = parseInt(this.config.ttl as string, 10) || 3600;
            this.config.forceWebSockets ||= false;

            if (this.config.auth) {
                const AdapterStore = commonTools.session(session, this.config.ttl);
                // Authentication checked by server itself
                this.store = new AdapterStore({ adapter: this });
            }

            this.getPort(
                this.config.port,
                !this.config.bind || this.config.bind === '0.0.0.0' ? undefined : this.config.bind || undefined,
                async port => {
                    if (parseInt(port as unknown as string, 10) !== this.config.port) {
                        this.log.error(`port ${this.config.port} already in use`);
                        return this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
                    }

                    this.config.port = port;
                    this.server.app = express();
                    // Detect user
                    this.server.app.use(this.detectUser);
                    // Deliver example and socket.io.js file
                    this.server.app.use(this.serveStaticFile);

                    try {
                        const webServer = new WebServer({
                            adapter: this,
                            secure: this.config.secure,
                            app: this.server.app,
                            http2: false,
                        });
                        // initialize and you can use your server as known
                        this.server.server = await webServer.init();

                        if (this.config.auth) {
                            // Install OAuth2 handler
                            this.server.app.use(cookieParser());
                            this.server.app.use(express.urlencoded({ extended: true }));
                            this.server.app.use(express.json());

                            // Activate OAuth2 server
                            this.oauth2Model = createOAuth2Server(this, {
                                app: this.server.app,
                                secure: this.config.secure,
                                accessLifetime: parseInt(this.config.ttl as string, 10) || 3600,
                                refreshLifetime: 60 * 60 * 24 * 7, // 1 week (Maybe adjustable?)
                                loginPage: '/login',
                            });
                        }
                    } catch (err) {
                        this.log.error(`Cannot create webserver: ${err}`);
                        this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
                        return;
                    }
                    if (!this.server.server) {
                        this.log.error(`Cannot create webserver`);
                        this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
                        return;
                    }

                    this.server.app.use((_req: Request, res: Response): void => {
                        res.status(404);
                        res.send('Not found');
                    });

                    let serverListening = false;
                    this.server.server.on('error', e => {
                        if (e.toString().includes('EACCES') && port <= 1024) {
                            this.log.error(
                                `node.js process has no rights to start server on the port ${port}.\n` +
                                    'Do you know that on linux you need special permissions for ports under 1024?\n' +
                                    'You can call in shell following scrip to allow it for node.js: "iobroker fix"',
                            );
                        } else {
                            this.log.error(`Cannot start server on ${this.config.bind || '0.0.0.0'}:${port}: ${e}`);
                        }
                        if (!serverListening) {
                            this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
                        }
                    });

                    // Start the web server
                    this.server.server.listen(
                        this.config.port,
                        !this.config.bind || this.config.bind === '0.0.0.0' ? undefined : this.config.bind || undefined,
                        () => {
                            void this.setState('info.connection', true, true);
                            serverListening = true;
                        },
                    );

                    const settings: SocketSettings = {
                        ttl: this.config.ttl as number,
                        port: this.config.port,
                        secure: this.config.secure,
                        auth: this.config.auth,
                        defaultUser: this.config.defaultUser,
                        language: this.config.language,
                        secret: this.secret,

                        crossDomain: true,
                        compatibilityV2: this.config.compatibilityV2,
                        forceWebSockets: this.config.forceWebSockets,
                    };

                    this.server.io = new SocketIO(settings, this);
                    const socketOptions: SocketIoOptions = {
                        pingInterval: toPingMs(this.config.pingInterval, 120000),
                        pingTimeout: toPingMs(this.config.pingTimeout, 30000),
                        cors: {
                            // for socket.4.x
                            origin: '*',
                            allowedHeaders: ['*'],
                            credentials: true,
                        },
                    };

                    this.server.io.start(
                        this.server.server,
                        // @ts-expect-error fix later
                        socketio,
                        { store: this.store, secret: this.secret },
                        socketOptions,
                    );
                },
            );
        } else {
            this.log.error('port missing');
            this.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
        }
    }

    async main(): Promise<void> {
        // On the slave of a redundant pair everything is loaded, but the server starts when its host is the master
        await (this as { redundancy?: { whenActive?: () => Promise<void> } }).redundancy?.whenActive?.();

        this.log.warn(
            'This adapter is deprecated: socket.io is no longer supported by ioBroker. Please use the adapter "ws" instead (web 10 has its own socket and no longer uses this instance).',
        );
        if (this.config.auth) {
            const { origins, invalid } = parseLoginOrigins(this.config.loginOrigins);
            this.loginOrigins = origins;
            if (invalid.length) {
                this.log.warn(
                    `Allowed addresses for the login: ${invalid.join(', ')} ignored. An address looks like https://visu.example.com`,
                );
            }

            // Generate secret for session manager
            const systemConfig = await this.getForeignObjectAsync('system.config');
            if (systemConfig) {
                if (!systemConfig.native?.secret) {
                    systemConfig.native ||= {};
                    await new Promise<void>((resolve, reject) =>
                        randomBytes(24, (err: Error | null, buf: Buffer): void => {
                            if (err) {
                                reject(err);
                                return;
                            }
                            this.secret = buf.toString('hex');
                            void this.extendForeignObject('system.config', { native: { secret: this.secret } });
                            resolve();
                        }),
                    );
                } else {
                    this.secret = systemConfig.native.secret;
                }
            } else {
                this.log.error('Cannot find object system.config');
            }
        }

        if (this.config.secure) {
            // Load certificates
            await new Promise<void>(resolve =>
                this.getCertificates(
                    undefined,
                    undefined,
                    undefined,
                    (_err: Error | null | undefined, certificates: ioBroker.Certificates | undefined): void => {
                        this.certificates = certificates;
                        resolve();
                    },
                ),
            );
        }

        this.initWebServer();
    }
}

if (require.main !== module) {
    // Export the constructor in compact mode
    module.exports = (options: Partial<AdapterOptions> | undefined) => new SocketIoAdapter(options);
} else {
    // otherwise start the instance directly
    (() => new SocketIoAdapter())();
}
