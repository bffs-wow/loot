import Swal, { SweetAlertOptions } from 'sweetalert2';

/**
 * SweetAlert2 toast that can be dismissed by click/tap or a swipe.
 *
 * SweetAlert2 toasts ignore clicks by default and have no swipe gesture, so
 * bind both on the popup element once it opens. A drag past SWIPE_PX counts as
 * a swipe; a plain click/tap dismisses immediately.
 */
export function toast(options: SweetAlertOptions): void {
  const SWIPE_PX = 30;

  Swal.fire({
    position: 'top-end',
    toast: true,
    ...options,
    didOpen: (el) => {
      let startX = 0;
      let startY = 0;

      el.addEventListener('click', () => Swal.close());

      el.addEventListener(
        'touchstart',
        (event) => {
          const touch = event.touches[0];
          startX = touch.clientX;
          startY = touch.clientY;
        },
        { passive: true }
      );

      el.addEventListener('touchend', (event) => {
        const touch = event.changedTouches[0];
        const dx = Math.abs(touch.clientX - startX);
        const dy = Math.abs(touch.clientY - startY);
        if (dx > SWIPE_PX || dy > SWIPE_PX) {
          Swal.close();
        }
      });

      options.didOpen?.(el);
    },
  });
}
