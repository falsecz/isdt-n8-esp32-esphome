// g++ -std=c++17 -Wall tests/decoder_test.cpp -o tests/decoder_test && tests/decoder_test tests/capture.txt
#include "../esphome/components/isdt_n8/decoder.h"
#include <cstdio>
#include <fstream>
#include <string>
#include <vector>
using namespace n8link;
static Decoder d;
static int errors = 0;
static void check(const char *what, bool ok) { printf("%s %s\n", ok ? "ok  " : "FAIL", what); errors += !ok; }
// Builds a complete D5 frame including AA stuffing, so it takes the same path as real data.
static void send(int state, int mah, int mohm = 60, int code = 50, int cell = 1) {
  std::vector<uint8_t> p(39, 0);
  p[0] = 0xD5; p[1] = 2; p[2] = state; p[3] = 9; p[4] = cell; p[7] = code; p[14] = mohm; p[15] = mohm >> 8;
  for (int i = 0; i < 4; i++) p[24 + i] = (uint32_t) mah >> (8 * i);
  std::vector<uint8_t> f{0x32, 39};
  f.insert(f.end(), p.begin(), p.end());
  uint8_t sum = 0;
  for (auto b : f) sum += b;
  f.push_back(sum);
  d.feed(0xAA, 1);
  for (auto b : f) { d.feed(b, 1); if (b == 0xAA) d.feed(b, 1); }
}
static bool is(Verdict v, int h, float rated = 2000) { return verdict(d.slots[2], rated) == v && health(d.slots[2], rated) == h; }
static void ramp(int state, int to) { for (int m = 0; to < 0 ? m >= to : m <= to; m += to < 0 ? -10 : 50) send(state, m); }
int main(int argc, char **argv) {
  if (argc > 1) {  // real capture, hex
    Decoder c; std::ifstream in(argv[1]); std::string l;
    while (std::getline(in, l)) for (size_t i = 0; i + 1 < l.size(); i += 2) c.feed(std::stoi(l.substr(i, 2), nullptr, 16), 1);
    check("capture: 1249 frames, none bad", c.frames == 1249 && c.bad_frames == 0 && c.bytes == c.good_bytes);
    check("capture: charge, NiMH, 500 mA", c.mode == 0 && c.chemistry == 9 && c.current_ma == 500);
  }
  send(0, 0, 0, 0, 4); check("empty slot", is(EMPTY, -1));
  send(3, 5); check("charging, low resistance", is(NOT_MEASURED, -1));
  send(3, 5, 616); check("charging, high resistance means nothing", is(NOT_MEASURED, -1));
  send(4, 12, 60, 8); check("rejected by the charger", is(DISCARD, -1));
  send(4, 12, 60, 3); check("stopped by temperature", is(SUSPECT, -1));
  ramp(0x0B, 1500); ramp(0x0B, -1800); check("analyze: discharging", is(MEASURING, -1));
  send(0x0B, 5); check("analyze: recharging, 1800 of 2000 mAh", is(GOOD, 90));
  send(0x0C, 2100); check("recharge amount does not replace the capacity", is(GOOD, 90) && is(WEAK, 72, 2500));
  send(0, 0, 0, 0, 4); send(3, 5); check("new cell starts from scratch", is(NOT_MEASURED, -1));
  ramp(0x0B, 500); ramp(0x0B, -1000); send(0x0C, 1200); check("1000 of 2000 mAh", is(DISCARD, 50));
  send(0, 0, 0, 0, 4); ramp(0x0D, -300); send(0x0D, 5); check("cycle: first discharge is ignored", is(MEASURING, -1));
  ramp(0x0D, 1900); ramp(0x0D, -1700); send(0x0D, 5); check("cycle: second discharge counts", is(GOOD, 85));
  send(0, 0, 0, 0, 4); send(0x0F, 5); send(0x0F, -900); send(0x10, 5); check("activation is ignored", is(NOT_MEASURED, -1));
  check("no bad synthetic frames", d.bad_frames == 0);
  return errors;
}
