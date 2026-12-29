import { type NextFunction, type Request, type Response } from 'express';
import { Adapter, type AdapterOptions } from '@iobroker/adapter-core';
import type { SocketIoAdapterConfig } from './types';
export declare class SocketIoAdapter extends Adapter {
    config: SocketIoAdapterConfig;
    private server;
    private readonly socketIoFile;
    private store;
    private secret;
    /** Pages on other servers that get an access token after the login */
    private loginOrigins;
    private certificates;
    /** Model of the OAuth2 server, only with authentication */
    private oauth2Model;
    constructor(options?: Partial<AdapterOptions>);
    onUnload(callback: () => void): void;
    onMessage(obj: ioBroker.Message): void;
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
    private checkLogin;
    detectUser: (req: Request, res: Response, next: NextFunction) => void;
    serveStaticFile: (req: Request, res: Response, next: NextFunction) => void;
    initWebServer(): void;
    main(): Promise<void>;
}
