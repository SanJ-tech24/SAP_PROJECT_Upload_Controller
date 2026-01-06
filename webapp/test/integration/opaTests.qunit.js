/* global QUnit */
QUnit.config.autostart = false;

sap.ui.require(["app/uploadcollection/test/integration/AllJourneys"
], function () {
	QUnit.start();
});
