// GalliGrid - ESP32 Arduino, Adafruit GFX and Adafruit SSD1306.
// All ESP32 inputs must be 3.3 V safe, including both ECHO lines.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);
constexpr int TRIG1 = 5, ECHO1 = 18, TRIG2 = 19, ECHO2 = 23, IR_PIN = 27;
constexpr int PARK_DISTANCE_CM = 15;
bool oled = false;

int readDistanceCM(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long duration = pulseIn(echo, HIGH, 30000);
  // A timeout is unknown, never a guaranteed free space.
  return duration ? int(duration * 17UL / 1000UL) : -1;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG1, OUTPUT);
  pinMode(ECHO1, INPUT);
  pinMode(TRIG2, OUTPUT);
  pinMode(ECHO2, INPUT);
  pinMode(IR_PIN, INPUT);
  Wire.begin(21, 22);
  Wire.beginTransmission(0x3C);
  oled = Wire.endTransmission() == 0 &&
         display.begin(SSD1306_SWITCHCAPVCC, 0x3C, true, false);
  if (oled) {
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
  }
}

const char* statusFor(int cm) {
  if (cm < 0) return "NO ECHO";
  return cm < PARK_DISTANCE_CM ? "PARKED" : "VACANT";
}

void loop() {
  int a = readDistanceCM(TRIG1, ECHO1);
  delay(50);
  int b = readDistanceCM(TRIG2, ECHO2);
  int ir = digitalRead(IR_PIN) == LOW ? 0 : 1;
  // GG1, distance 1 cm, distance 2 cm, raw IR level, OLED ready at boot
  Serial.printf("GG1,%d,%d,%d,%d\n", a, b, ir, int(oled));
  if (oled) {
    const char* slots[] = {statusFor(a), statusFor(b), ir ? "VACANT" : "PARKED"};
    display.clearDisplay();
    display.setCursor(15, 0);
    display.println("PARKING STATUS");
    for (int i = 0; i < 3; ++i) {
      display.setCursor(0, 20 + i * 14);
      display.print("Slot ");
      display.print(i + 1);
      display.print(": ");
      display.println(slots[i]);
    }
    display.display();
  }
  delay(300);
}
