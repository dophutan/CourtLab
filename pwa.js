'use strict';
(()=>{
 if(new URLSearchParams(location.search).get('qa')==='1')return;
 let prompt=null;const install=document.querySelector('#install-app');
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;install.hidden=false;});
 install.addEventListener('click',async()=>{if(!prompt)return;await prompt.prompt();await prompt.userChoice;prompt=null;install.hidden=true;});
 window.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;});
 if('serviceWorker' in navigator&&window.isSecureContext)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();
