import { pinAvatarColor, projectModelLocalPin, resolvePendingModelCoords } from '@/lib/workspacePins';

function stylePinButton(btn, color, isActive) {
  Object.assign(btn.style, {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    background: isActive ? '#ffffff' : color,
    border: `2.5px solid ${isActive ? color : '#ffffff'}`,
    color: isActive ? color : '#fff',
    fontSize: '11px',
    fontWeight: '700',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
    cursor: 'pointer',
    transform: isActive ? 'scale(1.3)' : 'scale(1)',
    transition: 'transform 0.15s',
  });
}

function placeEl(el, pos) {
  if (!pos) {
    el.style.display = 'none';
    return;
  }
  el.style.display = '';
  el.style.left = `${pos.x}px`;
  el.style.top = `${pos.y}px`;
}

/** Sync numbered pin markers + pending preview on the 3D viewer overlay. */
export function syncModelPinOverlay(overlay, ctx) {
  const { pins, pendingPin, activePinId, modelRoot, camera, width, height, onPinClick, pinEls } = ctx;
  if (!overlay || !camera) return;

  for (const [idx, pin] of pins.entries()) {
    let entry = pinEls.get(pin.id);
    if (!entry) {
      const mount = document.createElement('div');
      mount.className = 'absolute pointer-events-auto';
      mount.style.transform = 'translate(-50%, -100%)';
      const btn = document.createElement('button');
      btn.type = 'button';
      mount.appendChild(btn);
      overlay.appendChild(mount);
      entry = { mount, btn, pinId: pin.id };
      pinEls.set(pin.id, entry);
    }

    const isActive = activePinId === pin.id;
    entry.btn.textContent = String(idx + 1);
    stylePinButton(entry.btn, pinAvatarColor(pin.author_name), isActive);
    entry.btn.onclick = (e) => { e.stopPropagation(); onPinClick?.(pin.id); };

    if (modelRoot) {
      placeEl(entry.mount, projectModelLocalPin(modelRoot, camera, width, height, pin));
    }
  }

  for (const [id, entry] of pinEls) {
    if (!pins.find(p => p.id === id)) {
      entry.mount.remove();
      pinEls.delete(id);
    }
  }

  let pendingEl = overlay.querySelector('[data-pending-pin]');
  const coords = resolvePendingModelCoords(pendingPin);
  if (coords && modelRoot) {
    if (!pendingEl) {
      pendingEl = document.createElement('div');
      pendingEl.dataset.pendingPin = '1';
      pendingEl.className = 'absolute pointer-events-none';
      pendingEl.style.transform = 'translate(-50%, -100%)';
      pendingEl.innerHTML = '<div class="w-7 h-7 rounded-full bg-primary border-2 border-white flex items-center justify-center shadow-lg animate-bounce"><span class="w-2.5 h-2.5 rounded-full bg-white"></span></div>';
      overlay.appendChild(pendingEl);
    }
    placeEl(pendingEl, projectModelLocalPin(modelRoot, camera, width, height, coords));
  } else if (pendingEl) {
    pendingEl.remove();
  }
}

export function clearModelPinOverlay(overlay, pinEls) {
  for (const { mount } of pinEls.values()) mount.remove();
  pinEls.clear();
  overlay?.querySelector('[data-pending-pin]')?.remove();
}
