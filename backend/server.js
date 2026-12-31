
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const db = require("./database");
const bcrypt = require("bcryptjs");
const authRoutes = require("./auth");
const verifyToken = require("./authMiddleware");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);

// Home route
app.get("/", (req, res) => {
  res.send("MediCare Backend Connected to Firestore!");
});

// Get doctors
app.get("/api/doctors", async (req, res) => {
  try {
    const snapshot = await db.collection("doctors").get();

    const doctors = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({
      success: true,
      doctors
    });
  } catch (error) {
    console.error("Doctor error:", error);

    res.status(500).json({
      message: "Unable to fetch doctors"
    });
  }
});

// Add a new doctor - admin only
app.post("/api/doctors", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can add doctors"
      });
    }

    const {
      name,
      specialty,
      experience,
      availableTime
    } = req.body;

    if (
      typeof name !== "string" || !name.trim() ||
      typeof specialty !== "string" || !specialty.trim() ||
      typeof experience !== "string" || !experience.trim() ||
      typeof availableTime !== "string" || !availableTime.trim()
    ) {
      return res.status(400).json({
        message: "Please fill in all doctor details"
      });
    }

    // Check whether this doctor already exists
    const existing = await db.collection("doctors")
      .where("name", "==", name.trim())
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({
        message: "A doctor with this name already exists"
      });
    }

    const newDoctor = {
      name: name.trim(),
      specialty: specialty.trim(),
      experience: experience.trim(),
      availableTime: availableTime.trim()
    };

    const document = await db.collection("doctors")
      .add(newDoctor);

    res.status(201).json({
      message: "Doctor added successfully",
      doctor: {
        id: document.id,
        ...newDoctor
      }
    });

  } catch (error) {
    console.error("Add doctor error:", error);

    res.status(500).json({
      message: "Unable to add doctor"
    });
  }
});

// STAGE 15 - EDIT DOCTOR DETAILS

app.patch("/api/doctors/:id", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can edit doctors"
      });
    }

    const { specialty, experience, availableTime } = req.body;

    if (
      typeof specialty !== "string" || !specialty.trim() ||
      typeof experience !== "string" || !experience.trim() ||
      typeof availableTime !== "string" || !availableTime.trim()
    ) {
      return res.status(400).json({
        message: "Please fill in all details"
      });
    }

    const doctorRef = db.collection("doctors").doc(req.params.id);

    const doctorDoc = await doctorRef.get();

    if (!doctorDoc.exists) {
      return res.status(404).json({
        message: "Doctor not found"
      });
    }

    await doctorRef.update({
      specialty: specialty.trim(),
      experience: experience.trim(),
      availableTime: availableTime.trim()
    });

    res.json({
      message: "Doctor details updated successfully"
    });

  } catch (error) {
    console.error("Edit doctor error:", error);

    res.status(500).json({
      message: "Unable to edit doctor details"
    });
  }
});

// STAGE 15 - DELETE DOCTOR

app.delete("/api/doctors/:id", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can delete doctors"
      });
    }

    const doctorRef = db.collection("doctors").doc(req.params.id);
    const doctorDoc = await doctorRef.get();

    if (!doctorDoc.exists) {
      return res.status(404).json({
        message: "Doctor not found"
      });
    }

    const doctor = doctorDoc.data();

    // Check whether the doctor has appointments
    const appointments = await db.collection("appointments")
      .where("doctorName", "==", doctor.name)
      .limit(1)
      .get();

    if (!appointments.empty) {
      return res.status(409).json({
        message: "Cannot delete this doctor because appointments are linked to them."
      });
    }

    // Check whether the doctor has a login account
    const accounts = await db.collection("users")
      .where("doctorId", "==", req.params.id)
      .limit(1)
      .get();

    if (!accounts.empty) {
      return res.status(409).json({
        message: "Cannot delete this doctor because a login account is linked to them."
      });
    }

    await doctorRef.delete();

    res.json({
      message: "Doctor deleted successfully"
    });

  } catch (error) {
    console.error("Delete doctor error:", error);

    res.status(500).json({
      message: "Unable to delete doctor"
    });
  }
});

// STAGE 15 - VIEW REGISTERED USERS

app.get("/api/users", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can view registered users"
      });
    }

    const snapshot = await db.collection("users").get();

    const users = snapshot.docs.map(doc => {
      const user = doc.data();

      return {
        id: doc.id,
        name: user.name,
        email: user.email,
        role: user.role
      };
    });

    res.json({
      users
    });

  } catch (error) {
    console.error("Registered users error:", error);

    res.status(500).json({
      message: "Unable to load registered users"
    });
  }
});

// Create a login account for an existing doctor
app.post(
  "/api/doctors/:id/account",
  verifyToken,
  async (req, res) => {
    try {
      // Only admin can create doctor accounts
      if (req.user.role !== "admin") {
        return res.status(403).json({
          message: "Only administrators can create doctor accounts"
        });
      }

      const { email, password } = req.body;

      if (
        typeof email !== "string" ||
        !email.trim() ||
        typeof password !== "string" ||
        password.length < 8
      ) {
        return res.status(400).json({
          message: "Enter a valid email and a password of at least 8 characters"
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Find the selected doctor
      const doctorRef = db.collection("doctors").doc(req.params.id);
      const doctorDoc = await doctorRef.get();

      if (!doctorDoc.exists) {
        return res.status(404).json({
          message: "Doctor not found"
        });
      }

      const doctor = doctorDoc.data();

      // Check whether email is already registered
      const existingUser = await db.collection("users")
        .where("email", "==", normalizedEmail)
        .limit(1)
        .get();

      if (!existingUser.empty) {
        return res.status(409).json({
          message: "This email is already registered"
        });
      }

      // Hash the password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create doctor login account
      const userRef = await db.collection("users").add({
        name: doctor.name,
        email: normalizedEmail,
        password: hashedPassword,
        role: "doctor",
        doctorId: doctorRef.id
      });

      res.status(201).json({
        message: "Doctor login account created successfully",
        account: {
          id: userRef.id,
          name: doctor.name,
          email: normalizedEmail,
          role: "doctor"
        }
      });

    } catch (error) {
      console.error("Doctor account creation error:", error);

      res.status(500).json({
        message: "Unable to create doctor account"
      });
    }
  }
);



// Book an appointment - patients only
app.post("/api/appointments", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        message: "Only patients can book appointments"
      });
    }

    const { doctorName, date, time } = req.body;

    if (
      typeof doctorName !== "string" ||
        !doctorName.trim() ||
        typeof date !== "string" ||
        !date.trim() ||
        typeof time !== "string" ||
        !time.trim()
    ) {
      return res.status(400).json({
        message: "Please select a doctor, appointment date and time"
      });
    }

    // Check that the selected doctor exists
    const doctorSnapshot = await db.collection("doctors")
      .where("name", "==", doctorName.trim())
      .limit(1)
      .get();

    if (doctorSnapshot.empty) {
      return res.status(400).json({
        message: "Selected doctor does not exist"
      });
    }

    // Check date format and prevent past dates
    // Validate appointment date
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

if (!datePattern.test(date)) {
  return res.status(400).json({
    message: "Invalid appointment date format"
  });
}

const [year, month, day] = date.split("-").map(Number);

const selectedDate = new Date(year, month - 1, day);

// Check whether the date actually exists
const isValidDate =
  selectedDate.getFullYear() === year &&
  selectedDate.getMonth() === month - 1 &&
  selectedDate.getDate() === day;

// Get today's date using local time
const today = new Date();
today.setHours(0, 0, 0, 0);

if (!isValidDate || selectedDate < today) {
  return res.status(400).json({
    message: "Please select a valid future date"
  });
}


// STAGE 18 - VALIDATE DOCTOR AVAILABLE TIME

const doctor = doctorSnapshot.docs[0].data();

const workingHours = doctor.availableTime;

const timeMatch = workingHours.match(
  /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i
);

if (!timeMatch) {
  return res.status(400).json({
    message: "Doctor working hours are invalid"
  });
}

function convertToMinutes(hour, minute, period) {
  hour = Number(hour);
  minute = Number(minute);

  if (hour < 1 || hour > 12 || minute > 59) {
    return null;
  }

  if (period.toUpperCase() === "AM") {
    if (hour === 12) hour = 0;
  } else {
    if (hour !== 12) hour += 12;
  }

  return hour * 60 + minute;
}

const startMinutes = convertToMinutes(
  timeMatch[1],
  timeMatch[2],
  timeMatch[3]
);

const endMinutes = convertToMinutes(
  timeMatch[4],
  timeMatch[5],
  timeMatch[6]
);

const selectedTimeMatch = time.trim().match(
  /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
);

if (
  !selectedTimeMatch ||
  startMinutes === null ||
  endMinutes === null ||
  endMinutes <= startMinutes
) {
  return res.status(400).json({
    message: "Invalid appointment time"
  });
}

const selectedMinutes = convertToMinutes(
  selectedTimeMatch[1],
  selectedTimeMatch[2],
  selectedTimeMatch[3]
);

if (
  selectedMinutes === null ||
  selectedMinutes < startMinutes ||
  selectedMinutes + 60 > endMinutes ||
  (selectedMinutes - startMinutes) % 60 !== 0
) {
  return res.status(400).json({
    message: "Selected time is outside the doctor's available hours"
  });
}


// Check whether this appointment slot is already booked
const existingAppointments = await db.collection("appointments")
  .where("doctorName", "==", doctorName.trim())
  .where("date", "==", date)
  .where("time", "==", time.trim())
  .get();

const slotAlreadyBooked = existingAppointments.docs.some(doc => {
  const appointment = doc.data();

  return appointment.status !== "Cancelled";
});

if (slotAlreadyBooked) {
  return res.status(409).json({
    message: "This appointment slot is already booked. Please select another time."
  });
}   

const newAppointment = {
    patientName: req.user.name,
    email: req.user.email,
    doctorName: doctorName.trim(),
    date,
    time: time.trim(),
    status: "Pending",
    createdAt: new Date().toISOString()
};

    const document = await db.collection("appointments")
      .add(newAppointment);

    res.status(201).json({
      message: "Appointment booked successfully",
      appointment: {
        id: document.id,
        ...newAppointment
      }
    });

  } catch (error) {
    console.error("Booking error:", error);

    res.status(500).json({
      message: "Unable to book appointment"
    });
  }
});

// Get dashboard appointments
app.get("/api/dashboard", verifyToken, async (req, res) => {
  try {
    const user = req.user;
    let snapshot;

    if (user.role === "admin") {
      snapshot = await db.collection("appointments").get();

    } else if (user.role === "doctor") {
      snapshot = await db.collection("appointments")
        .where("doctorName", "==", user.name)
        .get();

    } else if (user.role === "patient") {
      snapshot = await db.collection("appointments")
        .where("email", "==", user.email)
        .get();

    } else {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const appointments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({
      user,
      appointments,
      totalAppointments: appointments.length
    });

  } catch (error) {
    console.error("Dashboard error:", error);

    res.status(500).json({
      message: "Unable to load dashboard"
    });
  }
});

// Update appointment status - doctors and admins only
// STAGE 13 - APPOINTMENT STATUS AND NOTIFICATIONS

app.patch(
  "/api/appointments/:id/status",
  verifyToken,
  async (req, res) => {
    try {
      const { status } = req.body;

      const allowedStatuses = [
        "Pending",
        "Confirmed",
        "Completed",
        "Cancelled"
      ];

      if (!["doctor", "admin"].includes(req.user.role)) {
        return res.status(403).json({
          message: "You are not allowed to update appointment status"
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid appointment status"
        });
      }

      const appointmentRef = db.collection("appointments")
        .doc(req.params.id);

      const appointmentDoc = await appointmentRef.get();

      if (!appointmentDoc.exists) {
        return res.status(404).json({
          message: "Appointment not found"
        });
      }

      const appointment = appointmentDoc.data();

      if (
        req.user.role === "doctor" &&
        appointment.doctorName !== req.user.name
      ) {
        return res.status(403).json({
          message: "You cannot update another doctor's appointment"
        });
      }

      await appointmentRef.update({
        status,
        updatedAt: new Date().toISOString()
      });

      // Create notification only when status changes
      if (appointment.status !== status) {

        const notificationMessages = {
          Confirmed: "Your appointment has been confirmed.",
          Completed: "Your appointment has been completed.",
          Cancelled: "Your appointment has been cancelled.",
          Pending: "Your appointment is now pending."
        };

        await db.collection("notifications").add({
          userEmail: appointment.email,
          appointmentId: req.params.id,
          title: "Appointment Update",
          message: notificationMessages[status],
          status,
          read: false,
          createdAt: new Date().toISOString()
        });
      }

      res.json({
        message: "Appointment status updated successfully",
        appointmentId: req.params.id,
        status
      });

    } catch (error) {
      console.error("Status update error:", error);

      res.status(500).json({
        message: "Unable to update appointment status"
      });
    }
  }
);

// ======================================
// STAGE 10 - PATIENT RECORD MANAGEMENT
// ======================================

// Get patient records
app.get("/api/patient-records", verifyToken, async (req, res) => {
  try {
    const user = req.user;
    let patients = [];

    if (user.role === "admin") {
      // Admin can view all registered patients
      const snapshot = await db.collection("users")
        .where("role", "==", "patient")
        .get();

      patients = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name,
        email: doc.data().email
      }));

    } else if (user.role === "doctor") {
      // Doctor can view only patients who booked with them
      const appointments = await db.collection("appointments")
        .where("doctorName", "==", user.name)
        .get();

      const patientEmails = [
  ...new Set(
    appointments.docs
      .map(doc => doc.data())
      .filter(appointment => appointment.status !== "Cancelled")
      .map(appointment => appointment.email)
  )
];

      for (const email of patientEmails) {
        const patientSnapshot = await db.collection("users")
          .where("email", "==", email)
          .where("role", "==", "patient")
          .limit(1)
          .get();

        if (!patientSnapshot.empty) {
          const patientDoc = patientSnapshot.docs[0];

          patients.push({
            id: patientDoc.id,
            name: patientDoc.data().name,
            email: patientDoc.data().email
          });
        }
      }

    } else {
      return res.status(403).json({
        message: "Only doctors and administrators can view patient records"
      });
    }

    // Attach fictional demo notes to each patient
    const result = [];

    for (const patient of patients) {
      const recordSnapshot = await db.collection("patientRecords")
        .where("patientEmail", "==", patient.email)
        .get();

      const records = recordSnapshot.docs
        .map(doc => ({
            id: doc.id,
            ...doc.data()
        }))
        .filter(record =>
            user.role === "admin" ||
            record.doctorName === user.name
        );

      result.push({
        ...patient,
        records
      });
    }

    res.json({
      success: true,
      patients: result
    });

  } catch (error) {
    console.error("Patient records error:", error);

    res.status(500).json({
      message: "Unable to fetch patient records"
    });
  }
});


// Add a fictional demo note
app.post("/api/patient-records", verifyToken, async (req, res) => {
  try {
    if (!["admin", "doctor"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Only doctors and administrators can add demo notes"
      });
    }

    const { patientEmail, demoNote } = req.body;

    if (
      typeof patientEmail !== "string" ||
      !patientEmail.trim() ||
      typeof demoNote !== "string" ||
      !demoNote.trim() ||
      demoNote.trim().length > 1000
    ) {
      return res.status(400).json({
        message: "Enter a patient email and a demo note of up to 1000 characters"
      });
    }

    const normalizedEmail = patientEmail.trim().toLowerCase();

    // Confirm that the patient exists
    const patientSnapshot = await db.collection("users")
      .where("email", "==", normalizedEmail)
      .where("role", "==", "patient")
      .limit(1)
      .get();

    if (patientSnapshot.empty) {
      return res.status(404).json({
        message: "Patient not found"
      });
    }

    const patient = patientSnapshot.docs[0].data();

    // Doctors can add notes only for their own patients
    // Doctors can add notes only for authorized patients
if (req.user.role === "doctor") {
  const appointmentSnapshot = await db.collection("appointments")
    .where("email", "==", normalizedEmail)
    .where("doctorName", "==", req.user.name)
    .get();

  const hasValidAppointment = appointmentSnapshot.docs.some(doc => {
    const appointment = doc.data();

    return ["Pending", "Confirmed", "Completed"]
      .includes(appointment.status);
  });

  if (!hasValidAppointment) {
    return res.status(403).json({
      message: "You do not have a valid appointment with this patient"
    });
  }
}

    const newRecord = {
      patientEmail: normalizedEmail,
      patientName: patient.name,
      demoNote: demoNote.trim(),
      createdBy: req.user.name,
      doctorName: req.user.role === "doctor" ? req.user.name : "Admin",
      updatedAt: new Date().toISOString()
    };

    const recordRef = await db.collection("patientRecords")
      .add(newRecord);

    res.status(201).json({
      message: "Demo note added successfully",
      record: {
        id: recordRef.id,
        ...newRecord
      }
    });

  } catch (error) {
    console.error("Add demo note error:", error);

    res.status(500).json({
      message: "Unable to add demo note"
    });
  }
});


// Update an existing fictional demo note
app.patch("/api/patient-records/:id", verifyToken, async (req, res) => {
  try {
    if (!["admin", "doctor"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const { demoNote } = req.body;

    if (
      typeof demoNote !== "string" ||
      !demoNote.trim() ||
      demoNote.trim().length > 1000
    ) {
      return res.status(400).json({
        message: "Enter a valid demo note of up to 1000 characters"
      });
    }

    const recordRef = db.collection("patientRecords")
      .doc(req.params.id);

    const recordDoc = await recordRef.get();

    if (!recordDoc.exists) {
      return res.status(404).json({
        message: "Record not found"
      });
    }

    const record = recordDoc.data();

    // Doctors can update only notes belonging to their patients
    // STAGE 18 - Secure patient record editing

if (req.user.role === "doctor") {

  // Check whether the note belongs to this doctor
  if (record.doctorName !== req.user.name) {
    return res.status(403).json({
      message: "You cannot update another doctor's demo note"
    });
  }

  // Check whether the doctor has a valid appointment
  const appointmentSnapshot = await db.collection("appointments")
    .where("email", "==", record.patientEmail)
    .where("doctorName", "==", req.user.name)
    .get();

  const hasValidAppointment = appointmentSnapshot.docs.some(doc => {
    const appointment = doc.data();

    return ["Pending", "Confirmed", "Completed"]
      .includes(appointment.status);
  });

  if (!hasValidAppointment) {
    return res.status(403).json({
      message: "You no longer have access to this patient's records"
    });
  }
}

    await recordRef.update({
      demoNote: demoNote.trim(),
      updatedAt: new Date().toISOString()
    });

    res.json({
      message: "Demo note updated successfully"
    });

  } catch (error) {
    console.error("Update demo note error:", error);

    res.status(500).json({
      message: "Unable to update demo note"
    });
  }
});

// STAGE 16 - VIEW PATIENT PROFILE

app.get("/api/profile", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        message: "Only patients can view this profile"
      });
    }

    const snapshot = await db.collection("users")
      .where("email", "==", req.user.email)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        message: "Patient not found"
      });
    }

    const user = snapshot.docs[0].data();

    res.json({
      profile: {
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        address: user.address || ""
      }
    });

  } catch (error) {
    console.error("Profile error:", error);

    res.status(500).json({
      message: "Unable to load patient profile"
    });
  }
});

// STAGE 16 - EDIT PATIENT PROFILE

app.patch("/api/profile", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        message: "Only patients can edit their profile"
      });
    }

    const { phone, address } = req.body;

    if (
      typeof phone !== "string" ||
      typeof address !== "string" ||
      phone.length > 20 ||
      address.length > 300
    ) {
      return res.status(400).json({
        message: "Please enter valid profile details"
      });
    }

    const snapshot = await db.collection("users")
      .where("email", "==", req.user.email)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        message: "Patient not found"
      });
    }

    await snapshot.docs[0].ref.update({
      phone: phone.trim(),
      address: address.trim()
    });

    res.json({
      message: "Profile updated successfully"
    });

  } catch (error) {
    console.error("Profile update error:", error);

    res.status(500).json({
      message: "Unable to update profile"
    });
  }
});

// ==================================
// STAGE 11 - APPOINTMENT REPORTS
// ==================================

app.get("/api/reports", verifyToken, async (req, res) => {
  try {

    // Only administrators can view reports
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can view reports"
      });
    }

    // Get all appointments
    const snapshot = await db.collection("appointments").get();

    const appointments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Calculate appointment status statistics
    const totalAppointments = appointments.length;

    const pending = appointments.filter(
      appointment => appointment.status === "Pending"
    ).length;

    const confirmed = appointments.filter(
      appointment => appointment.status === "Confirmed"
    ).length;

    const completed = appointments.filter(
      appointment => appointment.status === "Completed"
    ).length;

    const cancelled = appointments.filter(
      appointment => appointment.status === "Cancelled"
    ).length;

    // Count appointments for each doctor
    const doctorStats = {};

    appointments.forEach(appointment => {

      const doctor = appointment.doctorName;

      doctorStats[doctor] = (doctorStats[doctor] || 0) + 1;

    });

    res.status(200).json({

      totalAppointments,

      statusStatistics: {
        pending,
        confirmed,
        completed,
        cancelled
      },

      doctorStatistics: Object.entries(doctorStats).map(
        ([doctorName, count]) => ({
          doctorName,
          count
        })
      )

    });

  } catch (error) {

    console.error("Reports error:", error);

    res.status(500).json({
      message: "Unable to generate appointment reports"
    });

  }
});

// STAGE 13 - GET PATIENT NOTIFICATIONS

app.get("/api/notifications", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        message: "Only patients can view these notifications"
      });
    }

    const snapshot = await db.collection("notifications")
      .where("userEmail", "==", req.user.email)
      .get();

    const notifications = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Show newest notifications first
    notifications.sort((a, b) =>
      new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.json({
      notifications
    });

  } catch (error) {
    console.error("Get notifications error:", error);

    res.status(500).json({
      message: "Unable to load notifications"
    });
  }
});

// STAGE 13 - MARK NOTIFICATION AS READ

app.patch(
  "/api/notifications/:id/read",
  verifyToken,
  async (req, res) => {
    try {
      if (req.user.role !== "patient") {
        return res.status(403).json({
          message: "Only patients can update notifications"
        });
      }

      const notificationRef = db.collection("notifications")
        .doc(req.params.id);

      const notificationDoc = await notificationRef.get();

      if (!notificationDoc.exists) {
        return res.status(404).json({
          message: "Notification not found"
        });
      }

      const notification = notificationDoc.data();

      // Check notification ownership
      if (notification.userEmail !== req.user.email) {
        return res.status(403).json({
          message: "You cannot update this notification"
        });
      }

      await notificationRef.update({
        read: true
      });

      res.json({
        message: "Notification marked as read"
      });

    } catch (error) {
      console.error("Mark notification error:", error);

      res.status(500).json({
        message: "Unable to update notification"
      });
    }
  }
);

// STAGE 14 - GET AVAILABLE APPOINTMENT SLOTS

app.get("/api/available-slots", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        message: "Only patients can view available slots"
      });
    }

    const { doctorName, date } = req.query;

    if (!doctorName || !date) {
      return res.status(400).json({
        message: "Please select a doctor and date"
      });
    }

    // Find the selected doctor
    const doctorSnapshot = await db.collection("doctors")
      .where("name", "==", doctorName)
      .limit(1)
      .get();

    if (doctorSnapshot.empty) {
      return res.status(404).json({
        message: "Doctor not found"
      });
    }

    const doctor = doctorSnapshot.docs[0].data();

    // Read the doctor's working hours
    const workingHours = doctor.availableTime;
    const match = workingHours.match(
      /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i
    );

    if (!match) {
      return res.status(400).json({
        message: "Doctor's availability format is invalid"
      });
    }

    function toMinutes(hour, minute, period) {
      hour = Number(hour);
      minute = Number(minute);

      if (hour < 1 || hour > 12 || minute > 59) {
        throw new Error("Invalid working hours");
      }

      if (period.toUpperCase() === "AM") {
        if (hour === 12) hour = 0;
      } else {
        if (hour !== 12) hour += 12;
      }

      return hour * 60 + minute;
    }

    const start = toMinutes(match[1], match[2], match[3]);
    const end = toMinutes(match[4], match[5], match[6]);

    if (end <= start) {
      return res.status(400).json({
        message: "Invalid doctor working hours"
      });
    }

    // Create one-hour appointment slots
    const allSlots = [];

    for (let minutes = start; minutes + 60 <= end; minutes += 60) {
      const hour = Math.floor(minutes / 60);
      const period = hour >= 12 ? "PM" : "AM";
      const displayHour = hour % 12 || 12;

      allSlots.push(
        `${String(displayHour).padStart(2, "0")}:00 ${period}`
      );
    }

    // Find existing appointments for this doctor and date
    const bookedSnapshot = await db.collection("appointments")
      .where("doctorName", "==", doctorName)
      .where("date", "==", date)
      .get();

    const bookedSlots = bookedSnapshot.docs
      .map(doc => doc.data())
      .filter(appointment => appointment.status !== "Cancelled")
      .map(appointment => appointment.time);

    const availableSlots = allSlots.filter(
      slot => !bookedSlots.includes(slot)
    );

    res.json({
      doctorName,
      date,
      availableSlots
    });

  } catch (error) {
    console.error("Available slots error:", error);

    res.status(500).json({
      message: "Unable to load available slots"
    });
  }
});

// STAGE 17 - DOCTOR PROFILE API

app.get("/api/doctor-profile", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "doctor") {
      return res.status(403).json({
        message: "Only doctors can view this profile"
      });
    }

    const snapshot = await db.collection("doctors")
      .where("name", "==", req.user.name)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        message: "Doctor profile not found"
      });
    }

    const doctor = snapshot.docs[0].data();

    res.json({
      profile: {
        name: doctor.name,
        specialty: doctor.specialty,
        experience: doctor.experience,
        availableTime: doctor.availableTime
      }
    });

  } catch (error) {
    console.error("Doctor profile error:", error);

    res.status(500).json({
      message: "Unable to load doctor profile"
    });
  }
});

// Start backend
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`MediCare backend running on http://localhost:${PORT}`);
});
