/** The Vikram year of a date. It turns in spring, so from January to March it is a year less ahead. */
export const samvat = (date: Date): number => {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).format(date).split("-").map(Number);
  return year! + (month! > 3 ? 57 : 56);
};
