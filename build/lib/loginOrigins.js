"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseLoginOrigins = parseLoginOrigins;
/**
 * Addresses of web pages that get an access token after the login, from the settings of the instance
 *
 * The login page compares them with the origin of the requested page, so they are written as the browser writes an
 * origin: lower case, without a path and without the default port.
 *
 * @param setting list from the settings, undefined for an instance that was created before this setting existed
 * @returns the valid origins, and the entries that are no address of a web page
 */
function parseLoginOrigins(setting) {
    const origins = new Set();
    const invalid = [];
    for (const entry of Array.isArray(setting) ? setting : [setting]) {
        if (typeof entry !== 'string') {
            continue;
        }
        for (const address of entry.split(/[\s,;]+/).filter(Boolean)) {
            const url = /^https?:\/\//i.test(address) && URL.canParse(address) ? new URL(address) : null;
            // `*` is a valid character of a host for the parser, but there are no wildcards here
            if (url && !url.hostname.includes('*')) {
                origins.add(url.origin);
            }
            else {
                invalid.push(address);
            }
        }
    }
    return { origins: [...origins], invalid };
}
//# sourceMappingURL=loginOrigins.js.map