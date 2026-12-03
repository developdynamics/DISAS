"use strict";
/*
 * ATTENTION: An "eval-source-map" devtool has been used.
 * This devtool is neither made for production nor for readable output files.
 * It uses "eval()" calls to create a separate source file with attached SourceMaps in the browser devtools.
 * If you are trying to read the output file, select a different devtool (https://webpack.js.org/configuration/devtool/)
 * or disable the default devtool with "devtool: false".
 * If you are looking for production-ready output files, see mode: "production" (https://webpack.js.org/configuration/mode/).
 */
exports.id = "_instrument_sentry_server_config_ts";
exports.ids = ["_instrument_sentry_server_config_ts"];
exports.modules = {

/***/ "(instrument)/./lib/sentry-scrub-event.ts":
/*!***********************************!*\
  !*** ./lib/sentry-scrub-event.ts ***!
  \***********************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

eval("__webpack_require__.r(__webpack_exports__);\n/* harmony export */ __webpack_require__.d(__webpack_exports__, {\n/* harmony export */   scrubSentryEvent: () => (/* binding */ scrubSentryEvent)\n/* harmony export */ });\nfunction scrubSentryEvent(event) {\n    if (event.request) {\n        if (event.request.url) {\n            try {\n                const url = new URL(event.request.url);\n                url.search = \"\";\n                url.hash = \"\";\n                event.request.url = url.toString();\n            } catch  {\n                event.request.url = event.request.url.split(/[?#]/, 1)[0];\n            }\n        }\n        delete event.request.query_string;\n        delete event.request.data;\n        delete event.request.headers;\n        delete event.request.cookies;\n    }\n    delete event.user;\n    return event;\n}\n//# sourceURL=[module]\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiKGluc3RydW1lbnQpLy4vbGliL3NlbnRyeS1zY3J1Yi1ldmVudC50cyIsIm1hcHBpbmdzIjoiOzs7O0FBV08sU0FBU0EsaUJBQTRDQyxLQUFRO0lBQ2xFLElBQUlBLE1BQU1DLE9BQU8sRUFBRTtRQUNqQixJQUFJRCxNQUFNQyxPQUFPLENBQUNDLEdBQUcsRUFBRTtZQUNyQixJQUFJO2dCQUNGLE1BQU1BLE1BQU0sSUFBSUMsSUFBSUgsTUFBTUMsT0FBTyxDQUFDQyxHQUFHO2dCQUNyQ0EsSUFBSUUsTUFBTSxHQUFHO2dCQUNiRixJQUFJRyxJQUFJLEdBQUc7Z0JBQ1hMLE1BQU1DLE9BQU8sQ0FBQ0MsR0FBRyxHQUFHQSxJQUFJSSxRQUFRO1lBQ2xDLEVBQUUsT0FBTTtnQkFDTk4sTUFBTUMsT0FBTyxDQUFDQyxHQUFHLEdBQUdGLE1BQU1DLE9BQU8sQ0FBQ0MsR0FBRyxDQUFDSyxLQUFLLENBQUMsUUFBUSxFQUFFLENBQUMsRUFBRTtZQUMzRDtRQUNGO1FBRUEsT0FBT1AsTUFBTUMsT0FBTyxDQUFDTyxZQUFZO1FBQ2pDLE9BQU9SLE1BQU1DLE9BQU8sQ0FBQ1EsSUFBSTtRQUN6QixPQUFPVCxNQUFNQyxPQUFPLENBQUNTLE9BQU87UUFDNUIsT0FBT1YsTUFBTUMsT0FBTyxDQUFDVSxPQUFPO0lBQzlCO0lBRUEsT0FBT1gsTUFBTVksSUFBSTtJQUNqQixPQUFPWjtBQUNUIiwic291cmNlcyI6WyIvaG9tZS96YWtpLXMvRGVza3RvcC9kaXNhcy1zY2FmZm9sZC9kaXNhcy9saWIvc2VudHJ5LXNjcnViLWV2ZW50LnRzIl0sInNvdXJjZXNDb250ZW50IjpbInR5cGUgU2NydWJiYWJsZUV2ZW50ID0ge1xuICByZXF1ZXN0Pzoge1xuICAgIHVybD86IHN0cmluZztcbiAgICBxdWVyeV9zdHJpbmc/OiB1bmtub3duO1xuICAgIGRhdGE/OiB1bmtub3duO1xuICAgIGhlYWRlcnM/OiB1bmtub3duO1xuICAgIGNvb2tpZXM/OiB1bmtub3duO1xuICB9O1xuICB1c2VyPzogdW5rbm93bjtcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBzY3J1YlNlbnRyeUV2ZW50PFQgZXh0ZW5kcyBTY3J1YmJhYmxlRXZlbnQ+KGV2ZW50OiBUKTogVCB7XG4gIGlmIChldmVudC5yZXF1ZXN0KSB7XG4gICAgaWYgKGV2ZW50LnJlcXVlc3QudXJsKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCB1cmwgPSBuZXcgVVJMKGV2ZW50LnJlcXVlc3QudXJsKTtcbiAgICAgICAgdXJsLnNlYXJjaCA9IFwiXCI7XG4gICAgICAgIHVybC5oYXNoID0gXCJcIjtcbiAgICAgICAgZXZlbnQucmVxdWVzdC51cmwgPSB1cmwudG9TdHJpbmcoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICBldmVudC5yZXF1ZXN0LnVybCA9IGV2ZW50LnJlcXVlc3QudXJsLnNwbGl0KC9bPyNdLywgMSlbMF07XG4gICAgICB9XG4gICAgfVxuXG4gICAgZGVsZXRlIGV2ZW50LnJlcXVlc3QucXVlcnlfc3RyaW5nO1xuICAgIGRlbGV0ZSBldmVudC5yZXF1ZXN0LmRhdGE7XG4gICAgZGVsZXRlIGV2ZW50LnJlcXVlc3QuaGVhZGVycztcbiAgICBkZWxldGUgZXZlbnQucmVxdWVzdC5jb29raWVzO1xuICB9XG5cbiAgZGVsZXRlIGV2ZW50LnVzZXI7XG4gIHJldHVybiBldmVudDtcbn1cbiJdLCJuYW1lcyI6WyJzY3J1YlNlbnRyeUV2ZW50IiwiZXZlbnQiLCJyZXF1ZXN0IiwidXJsIiwiVVJMIiwic2VhcmNoIiwiaGFzaCIsInRvU3RyaW5nIiwic3BsaXQiLCJxdWVyeV9zdHJpbmciLCJkYXRhIiwiaGVhZGVycyIsImNvb2tpZXMiLCJ1c2VyIl0sImlnbm9yZUxpc3QiOltdLCJzb3VyY2VSb290IjoiIn0=\n//# sourceURL=webpack-internal:///(instrument)/./lib/sentry-scrub-event.ts\n");

/***/ }),

/***/ "(instrument)/./sentry.server.config.ts":
/*!*********************************!*\
  !*** ./sentry.server.config.ts ***!
  \*********************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

eval("__webpack_require__.r(__webpack_exports__);\n/* harmony import */ var _sentry_nextjs__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @sentry/nextjs */ \"(instrument)/./node_modules/@sentry/nextjs/build/cjs/index.server.js\");\n/* harmony import */ var _sentry_nextjs__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(_sentry_nextjs__WEBPACK_IMPORTED_MODULE_1__);\n/* harmony import */ var _lib_sentry_scrub_event__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @/lib/sentry-scrub-event */ \"(instrument)/./lib/sentry-scrub-event.ts\");\n\n\n_sentry_nextjs__WEBPACK_IMPORTED_MODULE_1__.init({\n    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,\n    environment: \"development\",\n    sendDefaultPii: false,\n    beforeSend: _lib_sentry_scrub_event__WEBPACK_IMPORTED_MODULE_0__.scrubSentryEvent\n});\n//# sourceURL=[module]\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiKGluc3RydW1lbnQpLy4vc2VudHJ5LnNlcnZlci5jb25maWcudHMiLCJtYXBwaW5ncyI6Ijs7OztBQUF5QztBQUNtQjtBQUU1REEsZ0RBQVcsQ0FBQztJQUNWRyxLQUFLQyxRQUFRQyxHQUFHLENBQUNDLHNCQUFzQjtJQUN2Q0M7SUFDQUMsZ0JBQWdCO0lBQ2hCQyxZQUFZUixxRUFBZ0JBO0FBQzlCIiwic291cmNlcyI6WyIvaG9tZS96YWtpLXMvRGVza3RvcC9kaXNhcy1zY2FmZm9sZC9kaXNhcy9zZW50cnkuc2VydmVyLmNvbmZpZy50cyJdLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgKiBhcyBTZW50cnkgZnJvbSBcIkBzZW50cnkvbmV4dGpzXCI7XG5pbXBvcnQgeyBzY3J1YlNlbnRyeUV2ZW50IH0gZnJvbSBcIkAvbGliL3NlbnRyeS1zY3J1Yi1ldmVudFwiO1xuXG5TZW50cnkuaW5pdCh7XG4gIGRzbjogcHJvY2Vzcy5lbnYuTkVYVF9QVUJMSUNfU0VOVFJZX0RTTixcbiAgZW52aXJvbm1lbnQ6IHByb2Nlc3MuZW52Lk5PREVfRU5WLFxuICBzZW5kRGVmYXVsdFBpaTogZmFsc2UsXG4gIGJlZm9yZVNlbmQ6IHNjcnViU2VudHJ5RXZlbnQsXG59KTtcbiJdLCJuYW1lcyI6WyJTZW50cnkiLCJzY3J1YlNlbnRyeUV2ZW50IiwiaW5pdCIsImRzbiIsInByb2Nlc3MiLCJlbnYiLCJORVhUX1BVQkxJQ19TRU5UUllfRFNOIiwiZW52aXJvbm1lbnQiLCJzZW5kRGVmYXVsdFBpaSIsImJlZm9yZVNlbmQiXSwiaWdub3JlTGlzdCI6W10sInNvdXJjZVJvb3QiOiIifQ==\n//# sourceURL=webpack-internal:///(instrument)/./sentry.server.config.ts\n");

/***/ })

};
;