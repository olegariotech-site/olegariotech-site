(function(){
  'use strict';

  function installFooter(){
    if(document.body.dataset.page!=='home')return;
    const footer=document.querySelector('footer.footer');
    const cookieButton=footer?.querySelector('[data-footer-cookie-settings]');
    if(!cookieButton||footer.dataset.otFooterV4==='1')return;

    cookieButton.addEventListener('click',()=>{
      if(typeof window.OTAnalytics?.openPreferences==='function')window.OTAnalytics.openPreferences();
      else location.href='/cookies/';
    });
    cookieButton.hidden=false;
    footer.dataset.otFooterV4='1';
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installFooter,{once:true});
  else installFooter();
})();
