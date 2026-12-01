export function numberToVietnameseWords(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return 'Không đồng';

  const units = ['', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const tens = ['', 'mười', 'hai mươi', 'ba mươi', 'bốn mươi', 'năm mươi', 'sáu mươi', 'bảy mươi', 'tám mươi', 'chín mươi'];

  const readGroup = (num: number, isHundreds: boolean): string => {
    const tram = Math.floor(num / 100);
    const chuc = Math.floor((num % 100) / 10);
    const donvi = num % 10;
    let s = '';

    if (tram > 0 || isHundreds) {
      s += `${units[tram]} trăm `;
      if (chuc === 0 && donvi > 0) s += 'lẻ ';
    }

    if (chuc > 1) {
      s += `${tens[chuc]} `;
      if (donvi === 1) s += 'mốt ';
      else if (donvi === 5) s += 'lăm ';
      else if (donvi > 0) s += `${units[donvi]} `;
    } else if (chuc === 1) {
      s += 'mười ';
      if (donvi === 5) s += 'lăm ';
      else if (donvi > 0) s += `${units[donvi]} `;
    } else if (chuc === 0 && donvi > 0 && tram > 0) {
      s += `${units[donvi]} `;
    } else if (chuc === 0 && donvi > 0 && tram === 0 && isHundreds) {
      s += `${units[donvi]} `;
    } else if (chuc === 0 && donvi > 0 && !isHundreds) {
      s += `${units[donvi]} `;
    }

    return s.trim();
  };

  const billions = Math.floor(n / 1_000_000_000);
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const remainder = n % 1_000;

  let result = '';

  if (billions > 0) {
    result += `${readGroup(billions, false)} tỷ `;
  }

  if (millions > 0) {
    result += `${readGroup(millions, billions > 0)} triệu `;
  }

  if (thousands > 0) {
    result += `${readGroup(thousands, billions > 0 || millions > 0)} nghìn `;
  }

  if (remainder > 0 || n === 0) {
    result += `${readGroup(remainder, billions > 0 || millions > 0 || thousands > 0)} `;
  }

  const clean = result.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Không đồng';
  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1);
  return `${capitalized} đồng`;
}
