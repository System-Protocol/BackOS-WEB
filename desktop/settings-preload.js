"use strict";

// Pont limité entre la fenêtre de réglage et l'application : trois actions, rien d'autre.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("backosSettings", {
  get: () => ipcRenderer.invoke("settings:get"),
  // `input` = { urls: "<adresses>", pins: "<empreintes de CA>" }
  test: (input) => ipcRenderer.invoke("settings:test", input),
  save: (input) => ipcRenderer.invoke("settings:save", input),
  close: () => ipcRenderer.invoke("settings:close"),
});
