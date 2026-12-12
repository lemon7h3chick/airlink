export type PassengerDraft = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  idType: string;
  idNumber: string;
  isLapInfant?: boolean;
  draftKey?: string;
  guardianKey?: string;
  autoCompanion?: boolean;
  lapOnly?: boolean;
  seatId?: number;
};

export function manilaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

export function passengerAge(dateOfBirth: string, today = manilaToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [birthYear, birthMonth, birthDay] = dateOfBirth.split("-").map(Number);
  const [year, month, day] = today.split("-").map(Number);
  let age = year! - birthYear!;
  if (month! < birthMonth! || (month === birthMonth && day! < birthDay!))
    age -= 1;
  return age;
}

export function needsSeat(passenger: PassengerDraft, today = manilaToday()) {
  const age = passengerAge(passenger.dateOfBirth, today);
  return !(age !== null && age < 2 && passenger.isLapInfant === true);
}
