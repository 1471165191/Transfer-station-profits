import dayjs from "dayjs";
import { RangeKey } from "../types/index.js";

export function getRangeDates(range: RangeKey) {
  const now = dayjs();
  const days = range === "1d" ? 1 : range === "7d" ? 7 : 30;
  return {
    start: now.subtract(days - 1, "day").startOf("day").toDate(),
    end: now.endOf("day").toDate(),
    days
  };
}

export function getTodayRange() {
  const now = dayjs();
  return {
    start: now.startOf("day").toDate(),
    end: now.endOf("day").toDate()
  };
}

export function enumerateDays(range: RangeKey) {
  const { days } = getRangeDates(range);
  const result: string[] = [];
  for (let index = days - 1; index >= 0; index -= 1) {
    result.push(dayjs().subtract(index, "day").format("YYYY-MM-DD"));
  }
  return result;
}
