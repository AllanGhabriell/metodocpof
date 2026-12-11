/* Release-aware service worker registration. Does not clear user data or reload forms. */
(()=>{if(!('serviceWorker'in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'))return;
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{});
})();
