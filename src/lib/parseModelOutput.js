// The backend already validates the model's JSON against a zod schema
// before it ever reaches the client. This function is a second, cheap
// guard on the client side: it doesn't re-implement validation, it just
// makes sure the response envelope itself is shaped the way the UI
// expects before we hand it to components. If the backend contract ever
// drifts (e.g. someone changes a field name), this fails loudly here
// instead of the UI silently rendering "undefined".
export function assertStudySetShape(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Response was not an object");
  }
  if (!Array.isArray(data.flashcards) || data.flashcards.length === 0) {
    throw new Error("Response had no flashcards");
  }
  if (!Array.isArray(data.quiz) || data.quiz.length === 0) {
    throw new Error("Response had no quiz questions");
  }
  return data;
}
