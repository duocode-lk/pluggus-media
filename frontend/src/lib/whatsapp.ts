/** Click-to-chat link: https://wa.me/94771234567?text=… */
export function waLink(e164: string, text?: string): string {
  const number = e164.replace(/\D/g, '');
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const jobEnquiry = (title: string, district: string) =>
  `Hi Pluggus Media, I'm interested in: ${title} (${district})`;
