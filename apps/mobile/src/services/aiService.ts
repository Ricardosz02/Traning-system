import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

if (!apiKey) {
  console.error("Brak klucza API Gemini. Sprawdź plik .env");
}

const genAI = new GoogleGenerativeAI(apiKey || "");

const DAY_NAMES: Record<number, string> = {
  1: "Poniedziałek",
  2: "Wtorek",
  3: "Środa",
  4: "Czwartek",
  5: "Piątek",
  6: "Sobota",
  7: "Niedziela",
};

export interface GeneratedExerciseItem {
  exercise_id: string;
  name: string;
  day_of_week: number;
  target_sets: number;
  target_reps: string;
  rest_time: number;
}

export const generateWorkoutPlan = async (
  goal: string,
  experience: string,
  equipment: string,
  availableExercises: { id: string; name: string }[],
  selectedDays: number[] = [1],
): Promise<GeneratedExerciseItem[]> => {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const sortedDays = [...selectedDays].sort((a, b) => a - b);
    const daysDescription = sortedDays
      .map((d) => `${d} (${DAY_NAMES[d] || "Dzień " + d})`)
      .join(", ");

    const exercisesListText = availableExercises
      .map((ex) => `- ID: ${ex.id}, Nazwa: ${ex.name}`)
      .join("\n");

    const prompt = `Jesteś ekspertem od treningu siłowego. Wygeneruj ${sortedDays.length}-dniowy plan treningowy na podstawie danych:
Cel: ${goal}
Staż: ${experience}
Sprzęt: ${equipment}
Wybrane dni treningowe (day_of_week): ${daysDescription}

Oto lista DOSTĘPNYCH ćwiczeń w bazie danych:
${exercisesListText}

ZASADY KRYTYCZNE:
1. Wybieraj ćwiczenia WYŁĄCZNIE z powyższej listy dostępnych ćwiczeń. Nie wymyślaj własnych nazw ani ID.
2. Wygeneruj ćwiczenia dla KAŻDEGO z wybranych dni: [${sortedDays.join(", ")}] (ok. 4-6 ćwiczeń na dzień).
3. Dobierz logiczny podział treningowy (np. FBW przy 2-3 dniach z przerwami, Upper/Lower lub Push/Pull/Legs, jeśli dni wypadają bezpośrednio po sobie, aby zadbać o regenerację mięśni).
4. Pole "day_of_week" może przyjmować WYŁĄCZNIE wartości z listy: [${sortedDays.join(", ")}].

Zwróć wynik jako czystą tablicę JSON, w formacie:
[
  {
    "exercise_id": "TUTAJ_WKLEJ_ID_Z_LISTY",
    "name": "Nazwa ćwiczenia z listy",
    "day_of_week": ${sortedDays[0]},
    "target_sets": 3,
    "target_reps": "8-12",
    "rest_time": 90
  }
]`;

    console.log(
      "Wysyłanie zapytania do modelu z listą",
      availableExercises.length,
      "ćwiczeń na dni:",
      sortedDays,
    );
    const result = await model.generateContent(prompt);
    const text = result.response.text();

    return JSON.parse(text);
  } catch (error) {
    console.error("Błąd podczas generowania planu z AI:", error);
    throw new Error("Nie udało się wygenerować planu.");
  }
};
