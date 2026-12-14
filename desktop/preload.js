"use strict";

// Exécuté avant la page, en environnement isolé. Il expose à la page :
//  - l'adresse de l'API choisie par l'application (lue par src/config/site.config.ts) ;
//  - `session` : de quoi garder la session ouverte SANS que la page ne voie jamais le jeton de
//    rafraîchissement (il reste dans le processus principal, chiffré par Windows). La page peut seulement
//    demander "enregistre", "renouvelle", "déconnecte" ; elle reçoit au plus un jeton d'accès de 15 min.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("backosDesktop", {
  apiUrl: ipcRenderer.sendSync("backos:get-api-url"),
  session: {
    store: (refreshToken) => ipcRenderer.invoke("session:store", refreshToken),
    refresh: () => ipcRenderer.invoke("session:refresh"),
    logout: (accessToken) => ipcRenderer.invoke("session:logout", accessToken),
    clear: () => ipcRenderer.invoke("session:clear"),
  },
});
