const assert = require('node:assert');
const { parseLoginOrigins } = require('../build/lib/loginOrigins');

describe('Allowed addresses for the login', function () {
    it('allows nothing without a setting', function () {
        for (const setting of [undefined, null, '', [], ['']]) {
            assert.deepStrictEqual(parseLoginOrigins(setting), { origins: [], invalid: [] });
        }
    });

    it('writes the addresses as the browser does', function () {
        assert.deepStrictEqual(
            parseLoginOrigins([
                'https://Visu.Example.com:443/page?a=b',
                ' http://192.168.1.5:3000 ',
                'http://[::1]:80/',
            ]),
            { origins: ['https://visu.example.com', 'http://192.168.1.5:3000', 'http://[::1]'], invalid: [] },
        );
    });

    it('takes several addresses in one entry and each of them once', function () {
        assert.deepStrictEqual(parseLoginOrigins('http://a, http://b;http://a/x'), {
            origins: ['http://a', 'http://b'],
            invalid: [],
        });
    });

    it('reports what is no address of a web page', function () {
        const invalid = [
            'visu.example.com',
            'visu:8080',
            '*',
            'https://*.example.com',
            'javascript:alert(1)',
            'http://',
            'null',
        ];
        assert.deepStrictEqual(parseLoginOrigins(invalid), { origins: [], invalid });
    });
});
