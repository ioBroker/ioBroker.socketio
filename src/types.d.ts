export interface SocketIoAdapterConfig {
    port: number | string;
    auth: boolean;
    secure: boolean;
    bind: string;
    ttl: number | string;
    /**
     * Addresses of web pages on other servers that get an access token after the login. Undefined for an instance
     * that was created before this setting existed.
     */
    loginOrigins?: string[];
    certPublic: string;
    certPrivate: string;
    certChained: string;
    defaultUser: string;
    leEnabled: boolean;
    leUpdate: boolean;
    language: ioBroker.Languages;
    leCheckPort: number | string;
    forceWebSockets: boolean;
    compatibilityV2: boolean;
    /** Interval in ms between the pings of the server (default 120000) */
    pingInterval: number | string;
    /** Time in ms to wait for the answer to a ping before the connection is closed (default 30000) */
    pingTimeout: number | string;
}
