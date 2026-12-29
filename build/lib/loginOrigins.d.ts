/**
 * Addresses of web pages that get an access token after the login, from the settings of the instance
 *
 * The login page compares them with the origin of the requested page, so they are written as the browser writes an
 * origin: lower case, without a path and without the default port.
 *
 * @param setting list from the settings, undefined for an instance that was created before this setting existed
 * @returns the valid origins, and the entries that are no address of a web page
 */
export declare function parseLoginOrigins(setting: unknown): {
    origins: string[];
    invalid: string[];
};
