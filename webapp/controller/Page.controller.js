
sap.ui.define([
  "sap/ui/thirdparty/jquery",
  "sap/base/util/deepExtend",
  "sap/ui/core/syncStyleClass",
  "sap/ui/core/mvc/Controller",
  "sap/m/ObjectMarker",
  "sap/m/MessageToast",
  "sap/m/UploadCollectionParameter",
  "sap/m/library",
  "sap/ui/model/json/JSONModel",
  "sap/ui/core/format/FileSizeFormat",
  "sap/ui/Device",
  "sap/ui/core/Fragment"
], function (jQuery, deepExtend, syncStyleClass, Controller, ObjectMarker, MessageToast, UploadCollectionParameter, MobileLibrary, JSONModel, FileSizeFormat, Device, Fragment) {
  "use strict";

  var ListMode = MobileLibrary.ListMode;
  var ListSeparators = MobileLibrary.ListSeparators;

  return Controller.extend("app.uploadcollection.controller.Page", {

    onInit: function () {
      var sPath = sap.ui.require.toUrl("app/uploadcollection/model/uploadCollection.json");
      var oModel = new JSONModel(sPath);
      this.getView().setModel(oModel);
      this.getView().setModel(new JSONModel(Device), "device");

      this.getView().setModel(new JSONModel({
        maximumFilenameLength: 55,
        maximumFileSize: 1000,
        mode: ListMode.SingleSelectMaster,
        uploadEnabled: true,
        uploadButtonVisible: true,
        enableEdit: true,
        enableDelete: true,
        visibleEdit: true,
        visibleDelete: true,
        listSeparatorItems: [ListSeparators.All, ListSeparators.None],
        showSeparators: ListSeparators.All,
        listModeItems: [
          { key: ListMode.SingleSelectMaster, text: "Single" },
          { key: ListMode.MultiSelect,        text: "Multi"  }
        ]
      }), "settings");

      // File types model (named)
      this.getView().setModel(new JSONModel({
        items:    ["jpg", "txt", "ppt", "doc", "xls", "pdf", "png"],
        selected: ["jpg", "txt", "ppt", "doc", "xls", "pdf", "png"]
      }), "fileTypes");

      // Update the title once data is loaded
      oModel.attachRequestCompleted(function () {
        this.byId("attachmentTitle").setText(this.getAttachmentTitleText());
      }.bind(this));

      // Keep your original delegate
      this.byId("UploadCollection").addEventDelegate({
        onBeforeRendering: function () {
          this.byId("attachmentTitle").setText(this.getAttachmentTitleText());
        }.bind(this)
      });
    },

    createObjectMarker: function (sId, oContext) {
      var mSettings = null;
      if (oContext.getProperty("type")) {
        mSettings = { type: "{type}", press: this.onMarkerPress };
      }
      return new ObjectMarker(sId, mSettings);
    },

    formatAttribute: function (sValue) {
      if (jQuery.isNumeric(sValue)) {
        return FileSizeFormat.getInstance({
          binaryFilesize: false,
          maxFractionDigits: 1,
          maxIntegerDigits: 3
        }).format(sValue);
      }
      return sValue;
    },

    onChange: function (oEvent) {
      var oUploadCollection = oEvent.getSource();
      var oCustomerHeaderToken = new UploadCollectionParameter({
        name: "x-csrf-token",
        value: "securityTokenFromModel"
      });
      oUploadCollection.addHeaderParameter(oCustomerHeaderToken);
    },

    onFileDeleted: function (oEvent) {
      this.deleteItemById(oEvent.getParameter("documentId"));
      MessageToast.show("FileDeleted event triggered.");
    },

    deleteItemById: function (sItemToDeleteId) {
      var oData = this.byId("UploadCollection").getModel().getData();
      var aItems = deepExtend({}, oData).items;
      jQuery.each(aItems, function (index) {
        if (aItems[index] && aItems[index].documentId === sItemToDeleteId) {
          aItems.splice(index, 1);
        }
      });
      this.byId("UploadCollection").getModel().setData({ items: aItems });
      this.byId("attachmentTitle").setText(this.getAttachmentTitleText());
    },


    onFilenameLengthExceed: function () { MessageToast.show("FilenameLengthExceed event triggered."); },
    onFileRenamed: function (oEvent) {
      var oData = this.byId("UploadCollection").getModel().getData();
      var aItems = deepExtend({}, oData).items;
      var sDocumentId = oEvent.getParameter("documentId");
      jQuery.each(aItems, function (index) {
        if (aItems[index] && aItems[index].documentId === sDocumentId) {
          aItems[index].fileName = oEvent.getParameter("item").getFileName();
        }
      });
      this.byId("UploadCollection").getModel().setData({ items: aItems });
      MessageToast.show("FileRenamed event triggered.");
    },
    onFileSizeExceed: function () { MessageToast.show("FileSizeExceed event triggered."); },
    onTypeMissmatch: function () { MessageToast.show("TypeMissmatch event triggered."); },

    onUploadComplete: function (oEvent) {
      var oUploadCollection = this.byId("UploadCollection");
      var oData = oUploadCollection.getModel().getData();

      oData.items.unshift({
        documentId: Date.now().toString(),
        fileName: oEvent.getParameter("files")[0].fileName,
        mimeType: "",
        thumbnailUrl: "",
        url: "",
        attributes: [
          { title: "Uploaded By", text: "You", active: false },
          { title: "Uploaded On", text: new Date().toLocaleDateString(), active: false },
          { title: "File Size", text: "505000", active: false }
        ],
        statuses: [{ title: "", text: "", state: "None" }],
        markers: [{}],
        selected: false
      });

      this.getView().getModel().refresh();
      this.byId("attachmentTitle").setText(this.getAttachmentTitleText());
      setTimeout(function () { MessageToast.show("UploadComplete event triggered."); }, 4000);
    },

    onBeforeUploadStarts: function (oEvent) {
      var oCustomerHeaderSlug = new UploadCollectionParameter({
        name: "slug",
        value: oEvent.getParameter("fileName")
      });
      oEvent.getParameters().addHeaderParameter(oCustomerHeaderSlug);
      MessageToast.show("BeforeUploadStarts event triggered.");
    },

    onFileTypeChange: function (oEvent) {
      this.byId("UploadCollection").setFileType(oEvent.getSource().getSelectedKeys());
    },

    getAttachmentTitleText: function () {
      var aItems = this.byId("UploadCollection").getItems();
      return "Uploaded (" + aItems.length + ")";
    },

    onModeChange: function (oEvent) {
      var oSettingsModel = this.getView().getModel("settings");
      if (oEvent.getParameters().selectedItem.getProperty("key") === ListMode.MultiSelect) {
        oSettingsModel.setProperty("/visibleEdit", false);
        oSettingsModel.setProperty("/visibleDelete", false);
        this.enableToolbarItems(true);
      } else {
        oSettingsModel.setProperty("/visibleEdit", true);
        oSettingsModel.setProperty("/visibleDelete", true);
        this.enableToolbarItems(false);
      }
    },

    onSelectionChange: function () {
      var oUploadCollection = this.byId("UploadCollection");
      if (oUploadCollection.getMode() === ListMode.MultiSelect) {
        this.byId("deleteSelectedButton").setEnabled(oUploadCollection.getSelectedItems().length > 0);
      }
    },

    onAttributePress: function (oEvent) {
      MessageToast.show("Attribute press event - " + oEvent.getSource().getTitle() + ": " + oEvent.getSource().getText());
    },

    onMarkerPress: function (oEvent) {
      MessageToast.show("Marker press event - " + oEvent.getSource().getType());
    },

    onOpenAppSettings: function () {
      var oView = this.getView();

      if (!this._pSettingsDialog) {
        this._pSettingsDialog = Fragment.load({
          id: oView.getId(),
          name: "app.uploadcollection.fragment.AppSettings",
          controller: this
        }).then(function (oSettingsDialog) {
          oView.addDependent(oSettingsDialog);
          return oSettingsDialog;
        });
      }

      this._pSettingsDialog.then(function (oSettingsDialog) {
        syncStyleClass("sapUiSizeCompact", oView, oSettingsDialog);
        oSettingsDialog.setContentWidth("42rem");
        oSettingsDialog.open();
      });
    },

    onDialogCloseButton: function () {
      this._pSettingsDialog.then(function (oSettingsDialog) {
        oSettingsDialog.close();
      });
    }
  });
});
