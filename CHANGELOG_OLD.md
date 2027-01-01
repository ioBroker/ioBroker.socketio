# Older changes
## 9.1.0 (2026-11-30)
* (@AlanSRU) Added the settings *Ping interval* and *Ping timeout* of socket.io (defaults unchanged: 120000/30000 ms), see ioBroker/socketio-package#25
* (@GermanBluefox) Improved authentication
* (@GermanBluefox) Updated packages

## 9.0.2 (2026-10-13)
* (@GermanBluefox) The listening port is reported to the registry of used resources of js-controller 8. Added `@iobroker/webserver` as a direct dependency
* (@GermanBluefox) Admin 7.6.20+ is required. Added Ukrainian and missing translations. Compact mode no longer can exit the whole host process
* (@GermanBluefox) Added `socket.io` as a direct dependency to fix the crash "socketClass is not a constructor" (#302)

## 9.0.0 (2026-09-24)
* (iobroker-bot) Adapter requires node.js >= 22 now.
* (@GermanBluefox) Updated packages

## 8.0.2 (2026-08-31)
* (@GermanBluefox) Updated packages

## 8.0.1 (2026-06-20)
* (@GermanBluefox) Updated packages
* (@GermanBluefox) Moved socketio server classes to a separate package
* (@GermanBluefox) A minimal node.js version is 20

## 7.1.3 (2026-04-13)
* (@GermanBluefox) Fixed possible problems
* (@GermanBluefox) Updated packages

## 7.0.8 (2025-03-04)
* (@GermanBluefox) Removed the frequent debug output

## 7.0.7 (2025-03-03)
* (@GermanBluefox) Corrected the problem with the user rights

## 7.0.6 (2025-02-28)
* (@GermanBluefox) Added OAuth2 support

## 7.0.1 (2025-02-11)
* (@GermanBluefox) Adapter was rewritten in TypeScript

## 6.7.1 (2024-06-26)
* (@GermanBluefox) Corrected call of getObjectView with null parameter

## 6.7.0 (2024-04-27)
* (foxriver76) ported to webserver

## 6.6.1 (2024-02-22)
* (@GermanBluefox) Just some packages were updated

## 6.6.0 (2023-10-13)
* (@GermanBluefox) Corrected adapter termination if the alias has no target

## 6.5.7 (2023-10-08)
* (foxriver76) upgrade socket-classes to fix error with vis subscriptions

## 6.5.6 (2023-09-28)
* (@GermanBluefox) upgraded socket-classes to correct the error by unsubscribing on client disconnect

## 6.5.5 (2023-09-14)
* (foxriver76) upgrade socket-classes to fix crash cases

## 6.5.3 (2023-09-05)
* (mcm1957) added missing node16 requirement

## 6.5.2 (2023-08-01)
* (@GermanBluefox) Added the subscribing on the specific instance messages

## 6.4.0 (2023-07-07)
(@GermanBluefox) extended the getObjects function with the possibility to read the list of IDs

## 6.3.5 (2023-03-17)
* (@GermanBluefox) Increased the max size of the message to 200MB

## 6.3.4 (2023-03-03)
* (@GermanBluefox) Allowed deletion of fullcalendar objects

## 6.3.3 (2022-12-22)
* (@GermanBluefox) used new socket-classes

## 6.3.1 (2022-11-27)
* (@GermanBluefox) Added `fileChange` event

## 6.2.0 (2022-11-08)
* (Apollon77) Prepare for future js-controller versions
* (@GermanBluefox) Function `getObjects` for web was extended by devices, channels and enums

## 6.1.10 (2022-08-24)
* (@GermanBluefox) Caught error by subscribing

## 6.1.8 (2022-07-08)
* (@GermanBluefox) Corrected getAdapterInstances method
