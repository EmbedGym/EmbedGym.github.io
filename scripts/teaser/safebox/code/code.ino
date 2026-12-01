#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 4, 5, 6, 7);

const int rowPins[4] = {22, 24, 26, 28};
const int colPins[4] = {30, 32, 34, 36};
const int RELAY = 13;
const char keys[4][4] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'},
};

char typed[5] = "";
int count = 0;
char last = 0;

char scanKeypad() {
  for (int r = 0; r < 4; r++) {
    digitalWrite(rowPins[r], LOW);
    for (int c = 0; c < 4; c++) {
      if (digitalRead(colPins[c]) == LOW) {
        digitalWrite(rowPins[r], HIGH);
        return keys[r][c];
      }
    }
    digitalWrite(rowPins[r], HIGH);
  }
  return 0;
}

void setup() {
  lcd.begin(16, 2);
  for (int i = 0; i < 4; i++) {
    pinMode(rowPins[i], OUTPUT);
    digitalWrite(rowPins[i], HIGH);
    pinMode(colPins[i], INPUT_PULLUP);
  }
  pinMode(RELAY, OUTPUT);
  lcd.print("Password: ");
}

void loop() {
  char key = scanKeypad();
  if (key && !last) {
    if (count == 4) {
      count = 0;
      digitalWrite(RELAY, LOW);
      lcd.clear();
      lcd.print("Password: ");
    }
    typed[count++] = key;
    typed[count] = '\0';
    lcd.setCursor(10, 0);
    lcd.print(typed);
    if (count == 4) {
      bool open = strcmp(typed, "1234") == 0;
      digitalWrite(RELAY, open);
      lcd.setCursor(0, 1);
      lcd.print(open ? "Opened" : "Wrong Password");
    }
  }
  last = key;
  delay(20);
}
