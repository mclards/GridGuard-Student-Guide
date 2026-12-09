# Watt a Theft! — An Electricity Anti-Theft and Automatic Reporting System

**System Platform:** **GridGuard** · **Designed, Developed, and Built by:** **Engr. Clards Montaño**

> [!TIP]
> **Interactive Student Guide & Live Offline Web Portal Preview:**
> Open the interactive web app at **[https://mclards.github.io/GridGuard-Student-Guide/](https://mclards.github.io/GridGuard-Student-Guide/)** — try the live Electricity Pipe Theft Simulator, test the **actual GridGuard Offline Web Portal** right in your browser ([Standalone Portal](https://mclards.github.io/GridGuard-Student-Guide/portal/index.html)), inspect every module, and practice all 25 thesis defense Q&As in Flashcard &amp; Mock Quiz mode!

Welcome! This student guide explains **GridGuard** in simple, everyday language — how the system works, every situation it catches, what each device unit does, how to wire a safe demo, how to use the live phone dashboard, and how to answer likely thesis/capstone defense questions.

---

## Quick Table of Contents

1. [What Is GridGuard?](#1-what-is-gridguard)
2. [System Overview (How Everything Connects)](#2-system-overview-how-everything-connects)
3. [All Situations GridGuard Detects](#3-all-situations-gridguard-detects)
4. [The 3 System Units & Main Modules](#4-the-3-system-units--main-modules)
5. [Safe Field Setup & Live Demo Guide](#5-safe-field-setup--live-demo-guide)
6. [Using the Offline Web Portal (Screenshots)](#6-using-the-offline-web-portal-screenshots)
7. [Quick Field Troubleshooting](#7-quick-field-troubleshooting)
8. [Study Defense Q&A (25 Likely Panelist Questions)](#8-study-defense-qa-25-likely-panelist-questions)

---

## 1. What Is GridGuard?

**Electricity theft ("jumper" / illegal tapping)** happens when someone connects wires **before** their official electric meter so the electricity they use never gets billed.

Think of electricity like **water flowing through a pipe**:
1. At the **street electric pole**, GridGuard measures how many Amps are sent toward a house.
2. Right **after the house's billing meter**, GridGuard measures how many Amps actually entered the house.
3. If the Pole sends **5.60 A** but only **1.18 A** reaches the meter, **4.42 A went missing along the way** — meaning someone tapped the wire illegally!
4. If the missing power lasts ~10 seconds (ignoring brief appliance startups like refrigerators), GridGuard **sounds a loud buzzer**, **saves a date-stamped event record**, and **automatically sends a text alert over 4G cellular**.

**No outdoor Wi-Fi or home internet is needed.** The pole box and house boxes talk over their own long-range **433 MHz wireless radio**, and you can inspect live readings directly on your phone using the pole box's built-in offline Wi-Fi.

---

## 2. System Overview (How Everything Connects)

![GridGuard System Topology Diagram](images/diagrams/system_topology.png)

```mermaid
flowchart LR
    POLE["Street Electric Pole\n(Clip-On Pole Sensors)"] --> MASTER["Master Box\n('Pole Brain')"]
    EXP["Optional Expansion Add-Ons\n(4 to 16 Houses Total)"] --> MASTER
    HOUSE["Customer Houses 1..16\n(kWh Meter + Clip-On Sensor)"] --> SLAVE["Slave Boxes\n('Meter Watchdogs')"]
    SLAVE <-->|"433 MHz Wireless Radio\n(No Internet Needed)"| MASTER
    MASTER -->|"4G LTE Cellular"| SMS["SMS Alert to\nElectric Company"]
    MASTER <-->|"Built-in Wi-Fi\n(mngt-gridguard.com)"| PHONE["Technician Phone\nor Student Laptop"]
```

---

## 3. All Situations GridGuard Detects

GridGuard does more than catch illegal jumper wires — it also recognizes when a box is tampered with, when power goes out normally, or when someone opens the pole cabinet.

![GridGuard All Detection Scenarios](images/diagrams/detection_scenarios.png)

| Situation | What the Pole Sees | What the House Box Sees | What GridGuard Does |
| :--- | :--- | :--- | :--- |
| **1. Normal Usage** | `4.08 A` leaving pole | `4.05 A` entering house | **NORMAL (Green)** — Readings match safely (`0.03 A` difference is well under the `0.50 A` limit). |
| **2. Illegal Tap ("Jumper")** | `5.60 A` leaving pole | `1.18 A` entering house | **THEFT ALERT (Red)** — `4.42 A` is missing before the meter! Buzzer alarms, log saves, and **4G SMS is sent**. |
| **3. Unplugged / Tampered Box Under Load** | `2.81 A` still flowing | House box stops replying | **TAMPER ALERT (Red)** — Shutting off, unplugging, or blocking the house box while electricity flows won't hide theft! |
| **4. Real Power Outage / Line Disconnected** | `0.00 A` (no flow) | House box is powered off | **OFFLINE (Gray)** — Marked offline cleanly during a blackout or utility disconnect with **no false alarm** and **no SMS spam**. |
| **5. Master Enclosure Cover Opened** | Optional fail-safe NC lid switch (`J_TMP`) triggers | — | **SECURITY ALERT** — Logs the exact date/time and sends a **4G SMS alert** when armed (pauses cleanly during **Timed Service Mode** for authorized maintenance). |

---

## 4. The 3 System Units & Main Modules

GridGuard uses **three modular units** so outdoor installation stays neat, weatherproof, and easy to expand:

| Unit | Role | How Many You Need | Plain-English Job |
| :--- | :--- | :---: | :--- |
| **Master Unit** | **"The Pole Brain"** | **1** per street pole | Sits at the pole. Reads the first **4 houses**, talks over wireless radio to all Slave boxes, runs the offline phone website, sounds the alarm buzzer, keeps exact date & time, and sends **4G SMS alerts**. |
| **Slave Unit** | **"The Meter Watchdog"** | **1** per house | Sits inside a sealed weatherproof box right beside a customer's kWh meter. Reads how much electricity goes through that house meter and replies to Master wirelessly. |
| **Expansion Add-On** | **"4-House Add-On"** | **0 to 3** (optional) | Stacks onto the Master unit like building blocks. Each add-on monitors **4 extra houses** (scaling **4 → 8 → 12 → 16** houses) automatically. |

### What the Main Modules Do

| Module / Part | What It Does in Simple Words |
| :--- | :--- |
| **ESP-32S Controller** | The small smart controller inside each Master and Slave box that watches readings, runs the offline website, and talks over radio. |
| **SCT-013 Clip-On Current Clamp** | Snaps around the outside of a power wire (like a clothespin) to read Amps safely **without cutting the `220V` wire**. |
| **ADS1115 Measurement Chip** | Reads the signal from up to 4 clip-on clamps with sharp, steady accuracy. |
| **433 MHz Radio (`HC-12` / `LoRa SX1278`)** | Acts like a long-range wireless walkie-talkie between the pole and houses (no internet needed; auto-detected at boot). |
| **4G LTE Cellular Modem** | Uses a regular prepaid SIM card so Master can text the electric company automatically. |
| **Battery-Backed Real-Time Clock** | Uses a coin battery (`CR2032`) so alert logs keep the exact date and time even after a blackout. |
| **Isolated 5V Power Supply** | Safely turns `220V AC` into `5V DC` to power the boxes continuously. |

---

## 5. Safe Field Setup & Live Demo Guide

![GridGuard Safe Wiring Diagram for Test Bench and Field Setup](images/diagrams/field_wiring_diagram.png)

### 5 Essential Safety & Placement Rules

1. **Always switch OFF `220V AC`** (turn off the main breaker AND the enclosure power switch) before touching any wires, plugs, or clamps.
2. **Never connect a laptop USB cable while `220V AC` is turned ON.** Disconnect `220V` first before doing any bench USB check.
3. **Clamp ONLY ONE wire — strictly BEFORE any customer breaker:** Snap the CT clamp around the **RED Live wire ONLY** with the small **`K → L`** arrow inside the clamp pointing toward the house. On the house side, place the Slave CT and sealed Slave box **at the kWh meter output — strictly BEFORE the customer's main breaker**, locked away from customer access so turning off the house breaker still keeps the Slave online reading `0.00 A` (**`NORMAL`**). *(Never clamp both Live and Neutral wires together, or their currents cancel out to `0.00 A`!)*
4. **Match Meter IDs & Radio Channels:** Each Slave unit has a unique Meter ID (e.g., `MTR-0001` through `MTR-0004`) paired to its matching line in the Master web portal on the same radio channel (`Channel 1` by default).
5. **Plug sensors in before clamping `100A` CTs:** If using `100A/50mA` clamps, plug the `3.5 mm` sensor plug into the box **before** snapping the clamp around a live wire.

### How to Demo All 4 Line Situations on a Test Bench

1. **Demo `NORMAL` (Green):** Plug a light bulb or fan into the **House Load** outlet after the kWh meter. Pole Amps and House Amps match cleanly.
2. **Demo `THEFT ALERT` (Red):** While the house load is running, plug a second fan or appliance into the **Illegal Tap Test Point** wired *before* the kWh meter. Pole Amps jump up while House Amps stay low → buzzer + log + 4G SMS trigger after ~10 seconds.
3. **Demo `TAMPER ALERT` (Red):** Turn on the **House Load** (or an illegal tap) so current flows from the pole, then switch OFF or unplug the **Slave Box** (`MTR-0001`). Master sees electricity still flowing with no reply and triggers a Tamper Alert!
4. **Demo `OFFLINE` (Gray):** Cut the **incoming service supply** so the pole wire reads `0.00 A` and the Slave box loses power completely. Master marks the house cleanly **Offline** with zero false alarms.

---

## 6. Using the Offline Web Portal (Screenshots)

1. Power ON the **Master** box. *(If field power-saving Wi-Fi sleep is enabled, press the Master button briefly to wake Wi-Fi.)*
2. Connect your phone or laptop to Wi-Fi:
   - **Wi-Fi Name:** `GridGuard-Pole01`
   - **Wi-Fi Password:** `gridguard123`
3. Open your browser and visit **`http://mngt-gridguard.com`** (or `http://192.168.4.1`).

### Login Screen

![GridGuard Login Screen](images/web_portal/web_login.png)

- **Default Login:** Username **`admin`** · Password **`admin1234`** *(change both under **Access Security** before outdoor deployment)*.

---

### Overview Tab — Live Readings & Alerts

![GridGuard Overview Dashboard](images/web_portal/web_dashboard.png)

- Watch live **`POLE (A)`**, **`HOUSE (A)`**, and **`MISSING (A)`** side-by-side for every house, plus online meter counts, radio signal channel, and queued text alerts.
- Instantly highlights **Normal** (Green), **Theft Alert** (Red), **Tamper Alert** (Red), and **Offline** (Gray).

---

### Customer Meters Tab — Assign Houses & Calibrate

![GridGuard Customer Meters Tab](images/web_portal/web_customers.png)

- Click **`+ Add Customer`** to connect each pole **Line (`Line 1..16`)** to its **Slave Meter ID (`MTR-0001..`)**, customer name, sensor rating, and theft limit (`0.50 A` default).
- Use **`Cal`** alongside a handheld clamp tester to fine-tune accuracy without touching any setup tools.

---

### Settings Tab — Hardware Auto-Check, Alert Number, Clock Sync & Wireless OTA Updates

![GridGuard Settings Tab](images/web_portal/web_settings.png)

- Click **`Check Hardware`** to verify how many sensor banks (Master + stacked add-ons) are connected.
- Set your **Pole No.**, enter the **Alert Mobile Number**, test cellular texting with **`Send Test Text`**, and tap **`Sync Clock to Device`** to copy your phone/laptop's time straight to Master.
- Use **Wireless Firmware Updates (OTA)** at the bottom of Settings to update **Master** directly over Wi-Fi (`firmware.bin` / `littlefs.bin`, password-protected) or wake a sealed **House Slave** via signed **433 MHz RF-Wake** to open a temporary 5-minute Wi-Fi OTA hotspot with a one-time password (turns Wi-Fi back OFF automatically when finished).

---

### Event Log Tab — Recorded Proof & Excel Export

![GridGuard Event Log Tab](images/web_portal/web_logs.png)

- Every theft, tamper, and security event is permanently recorded with date/time, customer, and missing Amps.
- Export clean records anytime with **`Export Excel`** or **`Export CSV`**.

---

### Access Security Tab — Passwords, Wi-Fi Auto-Sleep & Remote SMS Control

![GridGuard Access Security Tab](images/web_portal/web_security.png)

- Toggle between **Always On** (bench demos) and **Button / Timer Auto-Sleep** (field security), update passwords, arm the optional Master enclosure cover-open alarm (`J_TMP`), start **Timed Service Mode** during maintenance (auto-rearms 10s after cover closes or on timeout), or enable **Remote SMS Commands** (`AP ON/OFF <PIN>` and `SERVICE ON/OFF <PIN>`).

---

## 7. Quick Field Troubleshooting

| Problem | Likely Cause | Easy Fix |
| :--- | :--- | :--- |
| **Sensor reads `0.00 A` with load ON** | Both Red + Blue wires are inside the same clamp | Re-clamp around **ONLY the Red Live wire**. |
| **`GridGuard-Pole01` Wi-Fi missing** | Wi-Fi went to sleep for power saving | Press the Master wake button briefly inside the enclosure (or send the configured SMS wake PIN if enabled). |
| **House shows `TAMPER ALERT` right away** | Wrong Meter ID (`MTR-0001`), wrong radio channel, or Slave box turned off | Verify the house Meter ID and channel (`1`) match **Customer Meters** and **Settings**, and check Slave power & antennas. |
| **4G SMS fails to send** | SIM has PIN lock, zero SMS load, or weak cellular signal | Remove SIM PIN on a phone first, check prepaid SMS load, and test with **`Send Test Text`**. |
| **Expansion add-on shows disabled** | Duplicate or missing address setting on stacked add-on | Verify each stacked add-on uses a unique bank setting, then click **Check Hardware**. |
| **Master cover alarm rings during maintenance** | Optional fail-safe NC lid switch (`J_TMP`) is armed | Start **Timed Service Mode** (30 min) under **Access Security** or text **`SERVICE ON <PIN>`** from the alert number; it pauses cover-open buzzer/SMS and auto-rearms 10s after the cover closes. |
| **Forgot admin login password** | Changed password lost | Hold the Master reset button down for **5+ seconds** to restore default login (`admin` / `admin1234`). |

---

## 8. Study Defense Q&A (25 Likely Panelist Questions)

Preparing for your **thesis / capstone defense**? The 25 likely panelist questions below are arranged **hierarchically** from big-picture purpose down to technical details and future upgrades:

1. **A. Purpose, Origin & Consumer Impact (`Q1–Q5`)**
2. **B. Core Detection Logic & Electrical Scenarios (`Q6–Q11`)**
3. **C. Hardware Architecture & Component Choices (`Q12–Q17`)**
4. **D. Wireless Communication & Security (`Q18–Q21`)**
5. **E. Reliability, Scaling & Field Maintenance (`Q22–Q23`)**
6. **F. Safety Policy, Limitations & Future Upgrades (`Q24–Q25`)**

---

### A. Purpose, Origin & Consumer Impact (`Q1–Q5`)

#### Q1. How did the idea for *"Watt a Theft!" (GridGuard)* come about, and what real-world problem sparked it?
**It came directly from a widespread, hard-to-catch neighborhood problem:**
- **Hidden jumpers go unnoticed for months:** Illegal taps are often hidden inside ceilings, behind walls, or only connected late at night — making manual visual inspection slow, risky, and reactive.
- **Delayed discovery without hard proof:** Electric utilities and cooperatives normally notice non-technical losses only months later on monthly feeder audits, with no exact timestamped evidence of which line was tapped or when.
- **Automated pole-level watchdog:** Instead of waiting for complaints or blind house checks, GridGuard continuously compares pole output vs. meter input 24/7 and automatically texts linemen with exact pole number, time, and missing Amps.

#### Q2. Doesn't an anti-theft system only help the electric company? How does it actually benefit ordinary, honest consumers too?
**Stopping electricity theft directly protects honest paying families in four major ways:**
1. **Helps reduce shared Systems Loss on monthly bills:** Under utility billing rules (such as the *Systems Loss Charge* in the Philippines under RA 7832 / EPIRA), part of unbilled stolen electricity is legally spread across all paying customers. Catching jumpers helps bring down unfair pass-on charges for honest households.
2. **Prevents deadly residential electrical fires & electrocution:** Illegal jumpers are usually undersized, un-fused, and poorly taped — overheating wires and causing devastating house fires that put innocent neighboring families in danger.
3. **Prevents neighborhood brownouts & damaged appliances:** Hidden heavy illegal loads (such as unmetered air conditioners or welding shops) overload street transformers, causing voltage drops, flickering lights, and burnt refrigerator compressors across the whole block.
4. **Protects honest homeowners from secret neighbor taps:** Continuous pole-vs-meter logs quickly reveal if someone secretly tapped onto an honest customer's drop wire and prove the homeowner's own usage is clean.

#### Q3. How does this system help electric cooperatives, utility linemen, and local communities in daily operations?
- **Targeted, safer field dispatch:** Instead of checking 50 houses blindly along a street, linemen get a 4G SMS pinpointing the exact Pole No., Customer/Line, time, and missing Amps.
- **Fair, objective evidence:** Timestamped Excel/CSV proof logs replace guesswork and "he-said / she-said" disputes during inspections.
- **Affordable for local electric cooperatives:** One Master unit watches 4 to 16 houses with only ONE SIM card and works alongside existing kWh meters.

#### Q4. Why use GridGuard instead of replacing every household's meter with a pricey commercial smart meter?
Replacing every electric meter in an entire town is costly — and even smart meters inside houses **still miss illegal jumper wires tapped *before* the meter** unless the pole line is watched too. GridGuard works **right alongside existing analog or digital electric meters** at a much lower price per house, with zero monthly internet bills per home.

#### Q5. How does GridGuard stay fair to honest customers and protect household privacy?
- **Zero privacy intrusion:** GridGuard measures only total current flow (Amps) — no cameras, no microphones, never identifies private appliances, and never touches home Wi-Fi or personal internet.
- **No harsh automatic cutoffs:** Alerts trained utility personnel to inspect first rather than cutting power blindly to homes with medical equipment or honest wiring faults.
- **Fair tolerance & outage immunity:** Built-in `0.50 A` allowance, ~10-second surge filtering, and automatic `OFFLINE` blackout recognition shield honest households from false accusations.

---

### B. Core Detection Logic & Electrical Scenarios (`Q6–Q11`)

#### Q6. What if someone plugs in an appliance or taps wire *after* their electric meter (for example, inside their living room)?
Electricity that already passed through the kWh meter is **already counted on the customer's monthly electric bill**. Electricity theft ("jumper" / illegal tapping) happens when someone taps wires **between the street pole and the billing meter** so power is used without spinning the meter. That stolen bypass is what GridGuard watches continuously.

#### Q7. What happens during sudden power spikes, like when a refrigerator, air conditioner, or water pump turns on? Will that cause a false alarm?
**No — three smart checks stop appliance startups from causing false alarms:**
1. **Both sensors see the startup together:** A fridge or motor inside the house pulls the same startup surge through both the Pole wire and the House meter wire, so the *difference* between Pole and House stays almost zero.
2. **Smooth averaging:** Instead of panicking over one split-second jump, each sensor takes a steady average reading over a brief moment.
3. **Wait-and-confirm timer (~10 seconds):** Even if one wireless check briefly arrives slightly later during a sudden jump, GridGuard waits to see if missing electricity stays steady for several consecutive checks (~10 seconds) before ringing the buzzer, saving a record, or sending a text alert.

#### Q8. Won't small differences from long wires or sensor tolerance trigger false alarms?
**No — GridGuard has built-in wiggle room and easy on-screen adjustment:**
- **Ignores tiny idle hum:** When appliances are turned off, tiny electrical background hum is automatically ignored and treated as `0.00 A`.
- **Safe allowance (`0.50 A` default):** Minor harmless differences between pole and house stay safely **NORMAL (Green)** until more than `0.50 A` (roughly the power of a big electric fan or small heater) goes missing, and you can adjust this limit per house right from the website.
- **Easy matching (`Cal`):** A technician can match each sensor against a handheld clamp tester right inside **Customer Meters** without touching code.

#### Q9. What if a homeowner tries to trick the system by flipping off their house breaker or unplugging/breaking the Slave box?
**GridGuard catches both tricks:**
- **Installed safely before the house breaker:** The Slave clamp and sealed Slave box sit **right at the electric meter's outgoing wire — strictly before any house breaker — locked away from the homeowner**. So if someone switches off their house breaker, the Slave stays powered on and simply reports `0.00 A` (**NORMAL**).
- **Caught if unplugged while power flows:** If someone still tries to cut power to, unplug, or break the Slave box, Master checks the Pole wire. If electricity (`> 0.30 A`) is still flowing toward that house while the Slave stops replying, GridGuard sounds a **`TAMPER ALERT`** (Red), logs it, and sends a text alert!

#### Q10. How does GridGuard know the difference between a real brownout/blackout and someone tampering with the Slave box?
It checks **both sides together**:
- **Slave silent + Electricity still flowing at the Pole (`> 0.30 A`):** Someone unplugged, cut, or blocked the Slave box while still using power → **`TAMPER ALERT` (Red) + SMS Alert**.
- **Slave silent + Zero electricity at the Pole (`0.00 A`):** Power to that house truly went out or the electric company disconnected the line → **`OFFLINE` (Gray)** with **no false alarm** and **no wasted text alert**.

#### Q11. What if someone only connects an illegal jumper late at night (for example, 11 PM to 4 AM) and removes it before morning?
**GridGuard watches 24/7 even when inspectors are asleep:** As soon as a nighttime jumper lasts more than ~10 seconds, Master sends a 4G SMS alert and permanently saves the exact date, time, and missing Amps in flash memory using its coin-battery Real-Time Clock — so even if the wire is removed before sunrise, the utility still has clear proof of recurring nighttime theft.

---

### C. Hardware Architecture & Component Choices (`Q12–Q17`)

#### Q12. Why use an ESP-32S instead of an Arduino Uno or Arduino Nano?
**An Arduino Uno simply isn't strong enough to do all of GridGuard's jobs at once:**
- **Two brains working side-by-side:** The ESP-32S handles live electricity watching and wireless check-ins continuously on one side, while running the Wi-Fi website, 4G texting, and clock updates on the other — so opening the website on your phone never slows down theft detection.
- **Built-in Wi-Fi and storage:** It already has Wi-Fi for phones and built-in memory to save the entire website, customer list, and theft history without needing extra add-on shields or SD cards.
- **Extra connection ports:** It can talk cleanly to both the wireless radio and the 4G modem at the same time while still leaving USB free for setup.

#### Q13. Why add the external ADS1115 measurement chip instead of plugging sensors straight into the ESP32?
- **Much steadier and clearer readings:** The ESP32's built-in reader is noisy and less exact, making small `0.50 A` theft gaps harder to measure accurately. The **ADS1115** chip gives sharp, reliable, steady numbers.
- **Easy growth:** Four ADS1115 chips share the same two wire paths, letting Master grow effortlessly from **4 houses up to 16 houses**.

#### Q14. Why use clip-on SCT-013 clamps instead of cut-and-splice current sensors like the ACS712?
- **Safe without cutting wires:** A board sensor like `ACS712` requires cutting live `220V` wires and sending full house power directly through the circuit board. **SCT-013 clamps** snap gently around the outside of an insulated wire like a clothespin — keeping dangerous `220V` mains completely separated from the measuring board.
- **Handles heavy home loads:** Safely measures `30 A`, `50 A`, or `100 A` house lines without overheating.

#### Q15. Why use a 4G LTE modem instead of older, cheaper 2G text modules like the `SIM800L`?
Many mobile networks have already shut down or phased out old **`2G` and `3G` signals** (which `SIM800L` needs). Using a **`4G LTE`** modem guarantees reliable, modern SMS delivery with an ordinary prepaid SIM card.

#### Q16. Why add a separate Real-Time Clock with a coin battery when the unit already has Wi-Fi and 4G?
Because **GridGuard works completely offline outdoors** and doesn't rely on an internet clock. The coin-battery watch chip keeps the exact date and time for years — even through blackouts — so exported Excel reports always show accurate proof of when theft happened.

#### Q17. How do the boxes survive rain, outdoor heat, and electrical surges safely?
- **Sealed rainproof boxes:** Both Master and Slave units sit inside sealed plastic weatherproof enclosures with clean external sensor plugs.
- **Safe power conversion & fuses:** Master uses a sturdy **`5V 4A`** power supply (strong enough for 4G texting bursts without restarting) and each Slave uses a compact **`5V`** power module, each protected by fuses.

---

### D. Wireless Communication & Security (`Q18–Q21`)

#### Q18. Why use 433 MHz wireless radio (`HC-12` or `LoRa SX1278`) between the Pole and Houses instead of Wi-Fi, Bluetooth, or SIM cards in every Slave box?
- **Cannot be turned off by the homeowner:** Customers cannot stop monitoring by unplugging their home Wi-Fi router.
- **Zero monthly cost per house:** Only the **Master box at the pole** needs one SIM card; all Slave boxes talk to Master for free over `433 MHz` radio (supporting either `HC-12` or `LoRa SX1278`, auto-detected at boot).
- **Stronger outdoor reach:** `433 MHz` reaches up to **~500 m** outdoors (`HC-12`) — or even longer/more noise-immune links with `LoRa SX1278` — and passes through concrete walls and metal boxes far better than home Wi-Fi or Bluetooth.

#### Q19. Won't multiple Slave boxes talk at the same time on the same radio channel and scramble each other?
**No — Master runs a strict roll call:** Slaves **never speak unless spoken to**. Master calls **one house ID at a time** (with a short pause between houses) and only that single Slave replies. Because only one box speaks at any instant, signals never clash even with 16 houses.

#### Q20. Can a clever person hack, fake, or copy-and-replay the 433 MHz wireless signal from their house?
**No — every radio check-in has two locks, plus a backup trap:**
1. **Secret password stamp:** Every message between Master and Slave carries a hidden security stamp made with a shared secret key. Any fake message without that key is ignored immediately.
2. **One-time check number:** Master sends a fresh, changing number with every question (starting from a random number each boot), so recording yesterday's `"Normal"` answer and replaying it later gets rejected right away.
3. **Jamming trap:** Even if someone tries to block radio signals completely with interference while electricity (`> 0.30 A`) is still flowing on the pole wire, Master marks **`TAMPER ALERT`** automatically.

#### Q21. How do you stop text-alert spamming (draining SIM load) and keep neighbors out of the Master's Wi-Fi dashboard?
- **No SMS flooding:** Once a theft text goes out for a house, GridGuard waits through a cooldown timer (**`5 minutes` default**) before sending another text for that same line, and groups alerts neatly when cellular signal drops and comes back.
- **Locked-down Wi-Fi portal & Timed Service Mode:** Under **Access Security**, outdoor Master units keep Wi-Fi **OFF by default** until a lineman presses the button inside the locked enclosure (or sends `AP ON <PIN>` from the alert number). Wrong logins lock out for 5 minutes after 5 failed tries, only 1 device can sign in at a time, and you can hide the Wi-Fi name and change passwords anytime. During maintenance, **Timed Service Mode** (Portal button or `SERVICE ON <PIN>` SMS) pauses cover-open buzzer/SMS, logs `SERVICE_START`/`SERVICE_END`, and auto-rearms 10 seconds after closing the cover or on timeout.

---

### E. Reliability, Scaling & Field Maintenance (`Q22–Q23`)

#### Q22. What happens if power completely goes out at the street pole? Are saved names, passwords, and theft history erased?
**No:** Everything important (customer list, alert limits, passwords, and saved theft history) is stored in **permanent built-in memory (like a flash drive inside the chip)** so nothing is lost during blackouts, while the coin battery keeps the clock running accurately.

#### Q23. Can one pole handle more than 4 houses, and how do field technicians maintain it without false cover-open alarms?
- **Easy growth:** Master covers 4 houses by default, and adding up to **3 Expansion Add-Ons** scales smoothly to **8, 12, or 16 houses per pole** — detected automatically.
- **Phone-friendly maintenance, Timed Service Mode & Wireless OTA:** Any lineman can use a phone on **`http://mngt-gridguard.com`** to check live Amps, run **`Check Hardware`**, calibrate readings (**`Cal`**), sync the clock (**`Sync Clock to Device`**), test 4G texting (**`Send Test Text`**), export Excel reports (**`Export Excel`**), activate **Timed Service Mode** (30 min default via portal or `SERVICE ON <PIN>` SMS, auto-rearms 10s after cover closes), and perform **Wireless OTA Firmware Updates** on both Master (direct Wi-Fi OTA) and sealed House Slaves (433 MHz HMAC-triggered temporary Wi-Fi OTA with one-time password).

---

### F. Safety Policy, Limitations & Future Upgrades (`Q24–Q25`)

#### Q24. Why doesn't GridGuard automatically cut off power to a thief's house the moment theft is detected?
**By design, automatic remote cutoffs carry serious safety, medical, and legal risks** — accidentally cutting electricity to a home using medical equipment during a brief glitch or before physical inspection puts the utility at risk. GridGuard focuses on **reliable detection, dated proof logs, and instant text alerts** so trained linemen can inspect and take legal action safely on-site. *(If a utility ever wants auto-cutoff later, a relay switch can be added easily.)*

#### Q25. What are the system's current limitations, and what upgrades do you recommend for future researchers?
- **Current Limits:**
  - Built for **regular home `220V` single-line power** (4 to 16 houses per pole).
  - Needs **4G mobile signal** at the pole to send text alerts (though the buzzer and local event history still save offline even with zero signal).
  - Watches the flow of electricity (**Amps**) to catch tapping — it complements rather than replaces the electric company's official kWh billing meter.
- **Future Upgrades:** Add a **rechargeable backup battery or small solar panel** to Master so it keeps texting even during full line cuts, build an **online office map dashboard** showing alerts from many poles at once, and expand support to **heavy three-line commercial/factory buildings**.
