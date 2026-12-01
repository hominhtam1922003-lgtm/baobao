/**
 * Icon SVG độc quyền cho tiền tệ "Ngọc Tre" (viên ngọc bích lục bảo khắc dáng đốt/lá trúc viền vàng).
 * Thay thế hoàn toàn emoji kim cương xanh mặc định để đồng nhất thẩm mỹ Yubao trên mọi hệ điều hành.
 */
export function jadeIconSvg(size = 16, extraClass = ''): string {
  const cls = extraClass ? `jade-svg-icon ${extraClass}` : 'jade-svg-icon';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:inline-block;vertical-align:-0.18em;flex:none;">
    <defs>
      <linearGradient id="ybJadeOuter" x1="5" y1="3" x2="27" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#A7F3D0"/>
        <stop offset="40%" stop-color="#10B981"/>
        <stop offset="100%" stop-color="#047857"/>
      </linearGradient>
      <linearGradient id="ybJadeInner" x1="9" y1="6" x2="23" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#D1FAE5"/>
        <stop offset="55%" stop-color="#34D399"/>
        <stop offset="100%" stop-color="#059669"/>
      </linearGradient>
      <linearGradient id="ybJadeGold" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FDE68A"/>
        <stop offset="50%" stop-color="#F59E0B"/>
        <stop offset="100%" stop-color="#B45309"/>
      </linearGradient>
    </defs>
    <!-- Viền vàng ánh kim lục giác ngọc bích -->
    <path d="M16 2.2L26.2 8.2V23.8L16 29.8L5.8 23.8V8.2L16 2.2Z" fill="url(#ybJadeOuter)" stroke="url(#ybJadeGold)" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- Mặt cắt ngọc trung tâm -->
    <path d="M16 5.6L23 9.7V22.3L16 26.4L9 22.3V9.7L16 5.6Z" fill="url(#ybJadeInner)"/>
    <!-- Cạnh sáng phản quang phía trên -->
    <path d="M16 5.6L23 9.7L16 12.2L9 9.7L16 5.6Z" fill="#ECFDF5" fill-opacity="0.55"/>
    <!-- Lá trúc tinh xảo chạm nổi trong lòng ngọc -->
    <path d="M16 22.4C16 18.2 17.5 14.3 20.6 11.4C17.2 12.1 14.7 14.5 14.2 17.7C13.6 15.8 12.4 14.4 10.9 13.7C11.9 16.4 13.4 18.5 15.1 19.7V22.4H16Z" fill="#065F46" fill-opacity="0.82"/>
    <path d="M15.9 21.8C16 17.8 17.4 14.2 20.3 11.7C17.3 12.5 15.1 14.7 14.6 17.6" stroke="#D1FAE5" stroke-width="0.9" stroke-linecap="round"/>
    <!-- Điểm lấp lánh -->
    <circle cx="11.5" cy="9.8" r="1.35" fill="#FFFFFF" fill-opacity="0.9"/>
  </svg>`;
}
