
export function bindAccount(appRuntime, appServices, {openMeowlConfirm}) {
    appRuntime.$('btn-top-profile')?.addEventListener('click', (e) => {
      e.stopPropagation();
      appRuntime.$('profile-popover')?.classList.toggle('hidden');
    });
    appRuntime.$('profile-popover')?.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => {
      appRuntime.$('profile-popover')?.classList.add('hidden');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') appRuntime.$('profile-popover')?.classList.add('hidden');
    });

    appRuntime.$('btn-logout-or-reset').addEventListener('click', () => {
      appRuntime.$('profile-popover')?.classList.add('hidden');
      openMeowlConfirm('logout');
    });

}
