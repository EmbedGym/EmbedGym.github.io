// Keypad safebox demo for an Arduino Mega 2560, matching sbs_safebox.mp4.
// Four keys make one entry. LCD row 1 always shows "Password: " plus the
// keys typed so far. After the fourth key, row 2 shows "Opened" and the relay
// energizes if the code is 1234, otherwise "Wrong Password". The result stays
// until the next key press, which clears the screen, relocks and starts over.
#include <Keypad.h>
#include <LiquidCrystal.h>

const char PASSWORD[] = "1234";
const uint8_t CODE_LEN = 4;
const uint8_t RELAY_PIN = 3;  // active HIGH

const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'},
};
byte rowPins[ROWS] = {22, 24, 26, 28};  // R1..R4
byte colPins[COLS] = {30, 32, 34, 36};  // C1..C4
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

LiquidCrystal lcd(13, 12, 4, 5, 6, 7);  // RS, E, D4, D5, D6, D7

char entered[CODE_LEN + 1] = "";
uint8_t count = 0;

void showEntry() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Password: ");
  lcd.print(entered);
}

void setup() {
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  lcd.begin(16, 2);
  showEntry();
}

void loop() {
  char key = keypad.getKey();
  if (!key) return;

  // The first key after a finished entry starts over and relocks.
  if (count == CODE_LEN) {
    count = 0;
    entered[0] = '\0';
    digitalWrite(RELAY_PIN, LOW);
  }

  entered[count++] = key;
  entered[count] = '\0';
  showEntry();

  if (count == CODE_LEN) {
    lcd.setCursor(0, 1);
    if (strcmp(entered, PASSWORD) == 0) {
      digitalWrite(RELAY_PIN, HIGH);
      lcd.print("Opened");
    } else {
      lcd.print("Wrong Password");
    }
  }
}
