/** Request messages and names belong in the private conversation, never in push content. */
export function jobRequestNotice(url: string) {
  if (url !== "/account") return null;
  return {
    title: "جديد فحسابك",
    body: "دخل لحسابك باش تشوف الطلبات والردود الجديدة.",
    url: "/account",
  };
}