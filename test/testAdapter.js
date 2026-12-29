/* jshint -W097 */
/* jshint strict: false */
/* jslint node: true */
const expect = require('chai').expect;
const setup = require('@iobroker/legacy-testing');

let objects = null;
let states = null;
let onStateChanged = null;

const adapterShortName = setup.adapterName.substring(setup.adapterName.indexOf('.') + 1);
const runningMode = require('../io-package.json').common.mode;
const { readFileSync } = require('node:fs');

/** js-controller creates the user admin with this password */
const ADMIN_PASSWORD = 'iobroker';
const EXAMPLE_PAGE = readFileSync(`${__dirname}/../example/index.html`, 'utf8');
const LOGIN_PAGE = readFileSync(`${__dirname}/../public/index.html`, 'utf8');

/** The start page, requested with user and password in the URL */
async function getPage(user, pass) {
    const res = await fetch(`http://127.0.0.1:8084/?${new URLSearchParams({ user, pass })}`);
    return res.text();
}

const PORT = require('../io-package.json').native.port;

/** Wait until the adapter answers on its port */
async function waitForServer() {
    for (let i = 0; i < 30; i++) {
        try {
            await fetch(`http://127.0.0.1:${PORT}/auth`);
            return;
        } catch {
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }
    throw new Error(`Nothing answers on port ${PORT}`);
}

function checkConnectionOfAdapter(cb, counter) {
    counter = counter || 0;
    console.log(`Try check #${counter}`);
    if (counter > 30) {
        return cb && cb('Cannot check connection');
    }

    states.getState(`system.adapter.${adapterShortName}.0.alive`, (err, state) => {
        err && console.error(err);
        if (state && state.val) {
            cb && cb();
        } else {
            setTimeout(() => checkConnectionOfAdapter(cb, counter + 1), 1000);
        }
    });
}

describe(`Test ${adapterShortName} adapter`, function () {
    before(`Test ${adapterShortName} adapter: Start js-controller`, function (_done) {
        this.timeout(600000); // because of the first installation from npm

        setup.setupController(async () => {
            const config = await setup.getAdapterConfig();
            // enable adapter
            config.common.enabled = true;
            config.common.loglevel = 'debug';

            //config.native.dbtype   = 'sqlite';
            config.native.pingInterval = 10000;
            config.native.pingTimeout = '5000'; // admin may store a string
            config.native.auth = true;
            config.native.loginOrigins = ['https://Visu.example.com/page', 'visu.example.com'];

            await setup.setAdapterConfig(config.common, config.native);

            setup.startController(
                true,
                (id, obj) => {},
                (id, state) => onStateChanged && onStateChanged(id, state),
                (_objects, _states) => {
                    objects = _objects;
                    states = _states;
                    _done();
                },
            );
        });
    });

    it(`Test ${adapterShortName} instance object: it must exists`, function (done) {
        objects.getObject(`system.adapter.${adapterShortName}.0`, (err, obj) => {
            expect(err).to.be.null;
            expect(obj).to.be.an('object');
            expect(obj).not.to.be.null;
            done();
        });
    });

    it(`Test ${adapterShortName} adapter: Check if adapter started`, function (done) {
        this.timeout(60000);
        checkConnectionOfAdapter(res => {
            res && console.log(res);
            if (runningMode === 'daemon') {
                expect(res).not.to.be.equal('Cannot check connection');
            } else {
                //??
            }
            done();
        });
    });

    it(`Test ${adapterShortName} adapter: uses the configured ping`, async function () {
        this.timeout(10000);
        // the handshake of socket.io 2 (EIO 3) announces the ping settings of the server
        const res = await fetch('http://127.0.0.1:8084/socket.io/?EIO=3&transport=polling');
        const text = await res.text();
        const handshake = JSON.parse(text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1));
        expect(handshake.pingInterval).to.be.equal(10000);
        expect(handshake.pingTimeout).to.be.equal(5000);
    });

    it(`Test ${adapterShortName} adapter: page with user and password`, async function () {
        this.timeout(10000);
        expect(await getPage('admin', ADMIN_PASSWORD)).to.be.equal(EXAMPLE_PAGE);
        expect(await getPage('admin', 'wrong')).to.be.equal(LOGIN_PAGE);
    });

    it(`Test ${adapterShortName} adapter: no login with the password alone if the user has two-factor authentication`, async function () {
        this.timeout(10000);
        const obj = await objects.getObjectAsync('system.user.admin');
        const original = JSON.parse(JSON.stringify(obj));
        obj.common.externalAuthentication = { ...obj.common.externalAuthentication, totp: { secret: 'test' } };
        await objects.setObjectAsync(obj._id, obj);
        try {
            expect(await getPage('admin', ADMIN_PASSWORD)).to.be.equal(LOGIN_PAGE);
        } finally {
            await objects.setObjectAsync(original._id, original);
        }
        expect(await getPage('admin', ADMIN_PASSWORD)).to.be.equal(EXAMPLE_PAGE);
    });
    /**/

    it(`Test ${adapterShortName} adapter: tells the login page the allowed addresses`, async function () {
        this.timeout(20000);
        await waitForServer();
        const res = await fetch(`http://127.0.0.1:${PORT}/auth`);
        expect(await res.json()).to.deep.equal({ auth: true, loginOrigins: ['https://visu.example.com'] });
    });

    /*
    PUT YOUR OWN TESTS HERE USING
    it('Testname', function ( done) {
        ...
    });

    You can also use "sendTo" method to send messages to the started adapter
*/

    after(`Test ${adapterShortName} adapter: Stop js-controller`, function (done) {
        this.timeout(10000);

        setup.stopController(normalTerminated => {
            console.log(`Adapter normal terminated: ${normalTerminated}`);
            done();
        });
    });
});
