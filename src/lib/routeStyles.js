let activeMode = 'public';

function classifySheet(sheet) {
  const owner = sheet.ownerNode;
  if (owner) {
    const devId = owner.getAttribute?.('data-vite-dev-id') || '';
    if (devId.includes('app.css')) return 'public';
    if (devId.includes('admin_styles')) return 'admin';
  }
  try {
    const rules = sheet.cssRules;
    if (!rules || !rules.length) return null;
    for (let i = 0; i < Math.min(rules.length, 25); i++) {
      const text = rules[i].cssText || '';
      if (text.includes('--bg:') && text.includes('#10132e')) return 'public';
      if (text.includes('html.dcl')) return 'public';
      if (text.includes('--tw-') || text.includes('@layer properties') || text.includes('@layer theme')) {
        return 'admin';
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function setRouteStyleMode(mode) {
  activeMode = mode;
  const wantPublic = mode === 'public';
  for (const sheet of Array.from(document.styleSheets)) {
    const kind = classifySheet(sheet);
    if (kind === 'public') {
      sheet.disabled = !wantPublic;
    } else if (kind === 'admin') {
      sheet.disabled = wantPublic;
    }
  }
}

export async function activatePublicStyles() {
  activeMode = 'public';
  await import('../../app.css');
  if (activeMode !== 'public') return;
  setRouteStyleMode('public');
}

export function activateAdminStyles() {
  setRouteStyleMode('admin');
}
