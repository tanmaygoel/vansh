import { expect, it } from "vitest";
import { fixLatin } from "@/lib/family/names";

it.each([
  ["किरण", "Kirn", "Kiran"],
  ["किरण", "Kiran", "Kiran"],
  ["किरण", "Kirun", "Kiran"],
  ["सुनील", "Sunil", "Sunil"],
  ["हरिनारायण", "Harinath", "Harinarayan"],
  ["लक्ष्मी", "Laxmi", "Laxmi"],
  ["विवेक", "Vivek", "Vivek"],
  ["रीना", "Reena", "Reena"],
  ["शांति", "Shanti", "Shanti"],
  ["पुष्पा", "Pushpa", "Pushpa"],
  ["फ़रहान", "Farhan", "Farhan"],
  ["कमला", "Vimla", "Kamla"],
  ["रामलाल", "Ram", "Ramlal"],
  ["कृष्णा", "Krishna", "Krishna"],
  ["ज्ञान", "Gyan", "Gyan"],
  ["राम कुमार", "Ram", "Ram Kumar"],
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
