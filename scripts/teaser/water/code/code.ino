const int BUTTON = 2, CS = 10, DIN = 11, CLK = 13;
bool on = true;
bool wasPressed = false;

void send(byte reg, byte value) {
  digitalWrite(CS, LOW);
  shiftOut(DIN, CLK, MSBFIRST, reg);
  shiftOut(DIN, CLK, MSBFIRST, value);
  digitalWrite(CS, HIGH);
}

void showLevel(int rows) {
  for (int r = 1; r <= 8; r++) send(9 - r, r <= rows ? 0xFF : 0x00);
}

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(CS, OUTPUT);
  pinMode(DIN, OUTPUT);
  pinMode(CLK, OUTPUT);
  send(0x0C, 1);  // wake up
  send(0x0F, 0);  // test mode off
  send(0x0B, 7);  // scan all 8 rows
  send(0x09, 0);  // raw rows, no digit decode
  send(0x0A, 4);  // brightness
}

void loop() {
  int level = analogRead(A2);
  bool pressed = digitalRead(BUTTON) == LOW;
  if (pressed && !wasPressed) {
    on = !on;
  }
  wasPressed = pressed;
  int rows = level / 75;
  if (rows > 8) {
    rows = 8;
  }
  if (!on) {
    rows = 0;
  }
  showLevel(rows);
  delay(250);
}
