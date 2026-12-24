import { expect, it } from "vitest";
import { fixLatin } from "@/lib/family/names";

it.each([
  ["किरण", "Kirn", "Kiran"],
  ["किरण", "Kiran", "Kiran"],
  ["किरण", "Kirun", "Kiran"],
  ["सुनील", "Sunil", "Sunil"],
  ["सुरज", "Surj", "Suraj"],
  ["यश", "Yash", "Yash"],
  ["कमला", "Kamla", "Kamla"],
  ["धर्म", "Dharm", "Dharm"],
  ["ओमप्रकाश", "Omprakash", "Omprakash"],
  ["आनंद", "Anand", "Anand"],
  ["मोहन लाल", "Mohn Lal", "Mohan Lal"],
  ["Kirn", "Kirn", "Kirn"],
])("writes %s, given as %s, as %s", (native, given, right) => {
  expect(fixLatin(native, given)).toBe(right);
});
