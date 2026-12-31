
import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/api";

function App() {
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [page, setPage] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [editingDoctorId, setEditingDoctorId] = useState("");
  const [editDoctorData, setEditDoctorData] = useState({
    specialty: "",
    experience: "",
    availableTime: ""
  });
  const [editDoctorMessage, setEditDoctorMessage] = useState("");
  const [user, setUser] = useState(null);
  const [appointments, setAppointments] = useState([]);
  // Stage 12 - Search and Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");
  // Stage 11 - Reports
  const [reports, setReports] = useState(null);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [doctors, setDoctors] = useState([]);
  // STAGE 16 - PATIENT PROFILE

  const [patientProfile, setPatientProfile] = useState({
    name: "",
    email: "",
    phone: "",
    address: ""
  });
  // STAGE 17 - DOCTOR PROFILE

const [doctorProfile, setDoctorProfile] = useState({
  name: "",
  specialty: "",
  experience: "",
  availableTime: ""
});

const [doctorProfileLoading, setDoctorProfileLoading] = useState(false);

const [doctorProfileMessage, setDoctorProfileMessage] = useState("");

const [profileMessage, setProfileMessage] = useState("");
const [profileLoading, setProfileLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(false);
  // Patient Records States
const [patientRecords, setPatientRecords] = useState([]);

const [recordsLoading, setRecordsLoading] = useState(false);

const [recordMessage, setRecordMessage] = useState("");

const [selectedPatientEmail, setSelectedPatientEmail] = useState("");

const [demoNote, setDemoNote] = useState("");

const [editingRecordId, setEditingRecordId] = useState("");

const [savingRecord, setSavingRecord] = useState(false);
const [registeredUsers, setRegisteredUsers] = useState([]);
const [usersLoading, setUsersLoading] = useState(false);
const [usersError, setUsersError] = useState("");
  const [newDoctor, setNewDoctor] = useState({
  name: "",
  specialty: "",
  experience: "",
  availableTime: ""
  });
  const [doctorMessage, setDoctorMessage] = useState("");
  const [addingDoctor, setAddingDoctor] = useState(false);
  const [doctorAccount, setDoctorAccount] = useState({
  doctorId: "",
  email: "",
  password: ""
  });

const [accountMessage, setAccountMessage] = useState("");
const [creatingAccount, setCreatingAccount] = useState(false);

  const [doctorName, setDoctorName] = useState("");
  const [date, setDate] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

// STAGE 17 - DOCTOR APPOINTMENT DATE STATISTICS

const today = new Date();

const todayString =
  today.getFullYear() + "-" +
  String(today.getMonth() + 1).padStart(2, "0") + "-" +
  String(today.getDate()).padStart(2, "0");

const todaysAppointments = appointments.filter(
  (appointment) => appointment.date === todayString
);

const upcomingAppointments = appointments.filter(
  (appointment) => appointment.date > todayString
);

  // Stage 12 - Filter Appointments

const filteredAppointments = appointments.filter(
  (appointment) => {

    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (appointment.patientName || "")
        .toLowerCase()
        .includes(search) ||
      (appointment.doctorName || "")
        .toLowerCase()
        .includes(search);

    const matchesStatus =
      statusFilter === "All" ||
      (appointment.status || "Pending") === statusFilter;

    const matchesDate =
      dateFilter === "" ||
      appointment.date === dateFilter;

    return matchesSearch && matchesStatus && matchesDate;
  }
);

  // Load appointments for the logged-in user
  async function loadDashboard(token) {
    try {
      const response = await fetch(`${API_URL}/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load dashboard");
      }

      setUser(data.user);
      setAppointments(data.appointments || []);

    } catch (error) {
      localStorage.removeItem("medicareToken");
      setUser(null);
      setMessage(error.message);
    }
  }
  async function loadNotifications(token) {
  setNotificationsLoading(true);
  setNotificationError("");

  try {
    const response = await fetch(`${API_URL}/notifications`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load notifications"
      );
    }

    setNotifications(data.notifications || []);

  } catch (error) {
    setNotificationError(error.message);
  } finally {
    setNotificationsLoading(false);
  }
}

  // Stage 11 - Load Reports
async function loadReports(token) {
  setReportsLoading(true);
  setReportsError("");

  try {
    const response = await fetch(`${API_URL}/reports`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load reports"
      );
    }

    setReports(data);

  } catch (error) {
    setReportsError(error.message);
  } finally {
    setReportsLoading(false);
  }
}
  // Load Patient Records
async function loadPatientRecords(token) {
  setRecordsLoading(true);

  try {
    const response = await fetch(
      `${API_URL}/patient-records`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load patient records"
      );
    }

    const patients = data.patients || [];

    setPatientRecords(patients);

    setSelectedPatientEmail(current =>
      patients.some(patient => patient.email === current)
        ? current
        : patients[0]?.email || ""
    );

  } catch (error) {
    setRecordMessage(error.message);
  } finally {
    setRecordsLoading(false);
  }
}

  // Check whether a user is already logged in
  useEffect(() => {
    const token = localStorage.getItem("medicareToken");

    if (token) {
      loadDashboard(token);
    }
  }, []);
  // Load patient records for admin and doctors
useEffect(() => {
  if (
    user?.role !== "admin" &&
    user?.role !== "doctor"
  ) {
    setPatientRecords([]);
    return;
  }

  const token = localStorage.getItem("medicareToken");

  if (token) {
    loadPatientRecords(token);
  }
}, [user]);
  // Stage 11 - Load reports for Admin
useEffect(() => {
  if (user?.role !== "admin") {
    setReports(null);
    return;
  }

  const token = localStorage.getItem("medicareToken");

  if (token) {
    loadReports(token);
  }
}, [user]);

  // Load doctors for patient booking
  useEffect(() => {
    if (user?.role !== "patient" && user?.role !== "admin") return;

    async function loadDoctors() {
      try {
        const response = await fetch(`${API_URL}/doctors`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error("Unable to load doctors");
        }

        setDoctors(data.doctors || []);

      } catch (error) {
        setMessage(error.message);
      }
    }

    loadDoctors();
  }, [user]);
  useEffect(() => {
  if (user?.role !== "patient") {
    setNotifications([]);
    return;
  }

  const token = localStorage.getItem("medicareToken");

  if (token) {
    loadNotifications(token);
  }
}, [user]);
useEffect(() => {
  async function fetchAvailableSlots() {
    if (!doctorName || !date) {
      setAvailableSlots([]);
      setSelectedTime("");
      return;
    }

    const token = localStorage.getItem("medicareToken");

    setSlotsLoading(true);
    setSelectedTime("");

    try {
      const response = await fetch(
        `${API_URL}/available-slots?doctorName=${encodeURIComponent(doctorName)}&date=${encodeURIComponent(date)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load available slots");
      }

      setAvailableSlots(data.availableSlots || []);

    } catch (error) {
      console.error("Available slots error:", error);
      setAvailableSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }

  fetchAvailableSlots();
}, [doctorName, date]);

  // Login and registration
  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    const endpoint =
      page === "register" ? "register" : "login";

    const body =
      page === "register"
        ? { name, email, password }
        : { email, password };

    try {
      const response = await fetch(
        `${API_URL}/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      if (page === "register") {
        setMessage("Registration successful! Please log in.");
        setPage("login");
        setName("");
        setPassword("");
      } else {
        localStorage.setItem("medicareToken", data.token);
        await loadDashboard(data.token);
      }

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  // Book an appointment
  async function bookAppointment(event) {
  event.preventDefault();
  setMessage("");

  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(`${API_URL}/appointments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        doctorName,
        date,
        time: selectedTime
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Booking failed");
    }

    setMessage("Appointment booked successfully!");

    setDoctorName("");
    setDate("");
    setSelectedTime("");
    setAvailableSlots([]);

    await loadDashboard(token);

  } catch (error) {
    setMessage(error.message);
  }
}
  
async function addDoctor(event) {
  event.preventDefault();

  setAddingDoctor(true);
  setDoctorMessage("");

  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(`${API_URL}/doctors`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(newDoctor)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to add doctor");
    }

    setDoctorMessage("Doctor added successfully!");

    setNewDoctor({
      name: "",
      specialty: "",
      experience: "",
      availableTime: ""
    });

    // Refresh doctor list
    const doctorsResponse = await fetch(`${API_URL}/doctors`);
    const doctorsData = await doctorsResponse.json();

    if (doctorsResponse.ok) {
      setDoctors(doctorsData.doctors || []);
    }

  } catch (error) {
    setDoctorMessage(error.message);
  } finally {
    setAddingDoctor(false);
  }
}

async function updateDoctor() {
  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(
      `${API_URL}/doctors/${editingDoctorId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editDoctorData)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update doctor");
    }

    setDoctors((previousDoctors) =>
      previousDoctors.map((doctor) =>
        doctor.id === editingDoctorId
          ? { ...doctor, ...editDoctorData }
          : doctor
      )
    );

    setEditDoctorMessage("Doctor details updated successfully!");

    setEditingDoctorId("");

  } catch (error) {
    setEditDoctorMessage(error.message);
  }
}

async function loadRegisteredUsers() {
  const token = localStorage.getItem("medicareToken");

  setUsersLoading(true);
  setUsersError("");

  try {
    const response = await fetch(`${API_URL}/users`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load users");
    }

    setRegisteredUsers(data.users || []);

  } catch (error) {
    setUsersError(error.message);
  } finally {
    setUsersLoading(false);
  }
}

async function loadPatientProfile() {
  const token = localStorage.getItem("medicareToken");

  setProfileLoading(true);
  setProfileMessage("");

  try {
    const response = await fetch(`${API_URL}/profile`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load profile");
    }

    setPatientProfile(data.profile);

  } catch (error) {
    setProfileMessage(error.message);
  } finally {
    setProfileLoading(false);
  }
}

// STAGE 17 - LOAD DOCTOR PROFILE

async function loadDoctorProfile() {
  const token = localStorage.getItem("medicareToken");

  setDoctorProfileLoading(true);
  setDoctorProfileMessage("");

  try {
    const response = await fetch(
      `${API_URL}/doctor-profile`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load doctor profile"
      );
    }

    setDoctorProfile(data.profile);

  } catch (error) {
    setDoctorProfileMessage(error.message);
  } finally {
    setDoctorProfileLoading(false);
  }
}

async function updatePatientProfile(e) {
  e.preventDefault();

  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(`${API_URL}/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        phone: patientProfile.phone,
        address: patientProfile.address
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update profile");
    }

    setProfileMessage("Profile updated successfully!");

  } catch (error) {
    setProfileMessage(error.message);
  }
}

async function deleteDoctor(doctorId) {
  const confirmDelete = window.confirm(
    "Are you sure you want to delete this doctor?"
  );

  if (!confirmDelete) return;

  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(
      `${API_URL}/doctors/${doctorId}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message);
    }

    setDoctors((previousDoctors) =>
      previousDoctors.filter(
        (doctor) => doctor.id !== doctorId
      )
    );

    alert("Doctor deleted successfully!");

  } catch (error) {
    alert(error.message);
  }
}

async function createDoctorAccount(event) {
  event.preventDefault();

  setCreatingAccount(true);
  setAccountMessage("");

  const token = localStorage.getItem("medicareToken");

  try {
    const response = await fetch(
      `${API_URL}/doctors/${doctorAccount.doctorId}/account`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          email: doctorAccount.email,
          password: doctorAccount.password
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Account creation failed");
    }

    setAccountMessage("Doctor login account created successfully!");

    setDoctorAccount({
      doctorId: "",
      email: "",
      password: ""
    });

  } catch (error) {
    setAccountMessage(error.message);
  } finally {
    setCreatingAccount(false);
  }
}


  
  // Update appointment status
  async function updateStatus(appointmentId, status) {
    const token = localStorage.getItem("medicareToken");

    try {
      const response = await fetch(
        `${API_URL}/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ status })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Status update failed");
      }

      setMessage(data.message);
      await loadDashboard(token);

    } catch (error) {
      setMessage(error.message);
    }
  }

  // Add or Update Patient Demo Note
async function savePatientRecord(event) {
  event.preventDefault();

  setSavingRecord(true);
  setRecordMessage("");

  const token = localStorage.getItem("medicareToken");

  try {
    const isEditing = Boolean(editingRecordId);

    const url = isEditing
      ? `${API_URL}/patient-records/${editingRecordId}`
      : `${API_URL}/patient-records`;

    const response = await fetch(url, {
      method: isEditing ? "PATCH" : "POST",

      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },

      body: JSON.stringify(
        isEditing
          ? { demoNote }
          : {
              patientEmail: selectedPatientEmail,
              demoNote
            }
      )
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to save demo note"
      );
    }

    setDemoNote("");
    setEditingRecordId("");

    await loadPatientRecords(token);

    setRecordMessage(
      data.message || "Demo note saved successfully!"
    );

  } catch (error) {
    setRecordMessage(error.message);
  } finally {
    setSavingRecord(false);
  }
}


// Start editing an existing note
function editPatientRecord(patient, record) {
  setSelectedPatientEmail(patient.email);
  setDemoNote(record.demoNote);
  setEditingRecordId(record.id);
  setRecordMessage("");
}
  // Logout
  function logout() {
    localStorage.removeItem("medicareToken");
    setUser(null);
    setAppointments([]);
    setDoctors([]);
    setPatientRecords([]);
    setSelectedPatientEmail("");
    setDemoNote("");
    setEditingRecordId("");
    setRecordMessage("");
    setEmail("");
    setPassword("");
    setMessage("You have logged out.");
    setPage("login");
  }

  // Login and registration screen
  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>MediCare</h1>
          <p>Hospital Management System</p>

          <h2>
            {page === "login"
              ? "Login to Your Account"
              : "Create Patient Account"}
          </h2>

          <form onSubmit={handleSubmit}>
            {page === "register" && (
              <input
                type="text"
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}

            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password (minimum 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />

            <button type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : page === "login"
                ? "Login"
                : "Register"}
            </button>
          </form>

          {message && <p className="auth-message">{message}</p>}

          <p className="auth-switch">
            {page === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              className="text-button"
              onClick={() => {
                setMessage("");
                setPage(page === "login" ? "register" : "login");
              }}
            >
              {page === "login" ? "Register" : "Login"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // Dashboard screen
  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <h2>MediCare</h2>
        <button onClick={logout}>Logout</button>
      </header>

      <main className="dashboard-content">
        <h1>Welcome, {user.name}!</h1>

        <p>
          Account type: <strong>{user.role.toUpperCase()}</strong>
        </p>
        {/* STAGE 17 - DOCTOR PROFILE */}

{user.role === "doctor" && (
  <section className="booking-section">

    <h2>My Doctor Profile</h2>

    <button
      type="button"
      onClick={loadDoctorProfile}
    >
      View My Profile
    </button>

    {doctorProfileLoading && (
      <p>Loading doctor profile...</p>
    )}

    {doctorProfileMessage && (
      <p>{doctorProfileMessage}</p>
    )}

    {doctorProfile.name && (
      <div className="appointment-item">

        <p>
          <strong>Name:</strong> {doctorProfile.name}
        </p>

        <p>
          <strong>Specialty:</strong> {doctorProfile.specialty}
        </p>

        <p>
          <strong>Experience:</strong> {doctorProfile.experience}
        </p>

        <p>
          <strong>Available Hours:</strong> {doctorProfile.availableTime}
        </p>

      </div>
    )}

  </section>
)}

        {message && <p className="dashboard-message">{message}</p>}

        <div className="dashboard-card">
          <h3>Total Appointments</h3>
          <h2>{appointments.length}</h2>
        </div>
       {user.role === "doctor" && (
  <>
    <div className="report-card">
      <h3>Today's Appointments</h3>
      <p>{todaysAppointments.length}</p>
    </div>

    <div className="report-card">
      <h3>Upcoming Appointments</h3>
      <p>{upcomingAppointments.length}</p>
    </div>
  </>
)}

        
{/* ADMIN DOCTOR MANAGEMENT */}
{user.role === "admin" && (
  <section className="booking-section">
    <h2>Doctor Management</h2>
    <button
  type="button"
  onClick={loadRegisteredUsers}
>
  View Registered Users
</button>

{usersLoading && <p>Loading users...</p>}

{usersError && <p>{usersError}</p>}

{!usersLoading && registeredUsers.length > 0 && (
  <div className="appointment-list">
    <h3>Registered Users</h3>

    {registeredUsers.map((registeredUser) => (
      <div className="appointment-item" key={registeredUser.id}>
        <h4>{registeredUser.name}</h4>

        <p>
          <strong>Email:</strong> {registeredUser.email}
        </p>

        <p>
          <strong>Role:</strong> {registeredUser.role}
        </p>
      </div>
    ))}
  </div>
)}

{!usersLoading && !usersError && registeredUsers.length === 0 && (
  <p>No registered users found yet.</p>
)}

    <h3>Add New Doctor</h3>

    <form onSubmit={addDoctor}>
      <label>Doctor Name</label>

      <input
        type="text"
        placeholder="Enter doctor name"
        value={newDoctor.name}
        onChange={(e) =>
          setNewDoctor({
            ...newDoctor,
            name: e.target.value
          })
        }
        required
      />

      <label>Specialty</label>

      <input
        type="text"
        placeholder="Example: Cardiologist"
        value={newDoctor.specialty}
        onChange={(e) =>
          setNewDoctor({
            ...newDoctor,
            specialty: e.target.value
          })
        }
        required
      />

      <label>Experience</label>

      <input
        type="text"
        placeholder="Example: 5 years"
        value={newDoctor.experience}
        onChange={(e) =>
          setNewDoctor({
            ...newDoctor,
            experience: e.target.value
          })
        }
        required
      />

      <label>Available Time</label>

      <input
        type="text"
        placeholder="Example: 9:00 AM - 1:00 PM"
        value={newDoctor.availableTime}
        onChange={(e) =>
          setNewDoctor({
            ...newDoctor,
            availableTime: e.target.value
          })
        }
        required
      />

      <button type="submit" disabled={addingDoctor}>
        {addingDoctor ? "Adding..." : "Add Doctor"}
      </button>
    </form>

    {doctorMessage && (
      <p className="dashboard-message">
        {doctorMessage}
      </p>
    )}


{/* CREATE DOCTOR LOGIN ACCOUNT */}

<h3>Create Doctor Login Account</h3>

<form onSubmit={createDoctorAccount}>

  <label>Select Registered Doctor</label>

  <select
    value={doctorAccount.doctorId}
    onChange={(e) =>
      setDoctorAccount({
        ...doctorAccount,
        doctorId: e.target.value
      })
    }
    required
  >
    <option value="">Choose a doctor</option>

    {doctors.map((doctor) => (
      <option key={doctor.id} value={doctor.id}>
        {doctor.name}
      </option>
    ))}
  </select>

  <label>Doctor Email</label>

  <input
    type="email"
    placeholder="Enter doctor email"
    value={doctorAccount.email}
    onChange={(e) =>
      setDoctorAccount({
        ...doctorAccount,
        email: e.target.value
      })
    }
    required
  />

  <label>Temporary Password</label>

  <input
    type="password"
    placeholder="Minimum 8 characters"
    minLength={8}
    value={doctorAccount.password}
    onChange={(e) =>
      setDoctorAccount({
        ...doctorAccount,
        password: e.target.value
      })
    }
    required
  />

  <button type="submit" disabled={creatingAccount}>
    {creatingAccount
      ? "Creating Account..."
      : "Create Doctor Account"}
  </button>

</form>

{accountMessage && (
  <p className="dashboard-message">
    {accountMessage}
  </p>
)}

    <h3>Registered Doctors</h3>

    {doctors.length === 0 ? (
      <p>No doctors registered.</p>
    ) : (
      <div className="appointment-list">
        {doctors.map((doctor) => (
          <div className="appointment-item" key={doctor.id}>
            <h3>{doctor.name}</h3>
            <button
  type="button"
  onClick={() => {
    setEditingDoctorId(doctor.id);

    setEditDoctorData({
      specialty: doctor.specialty,
      experience: doctor.experience,
      availableTime: doctor.availableTime
    });

    setEditDoctorMessage("");
  }}
>
  Edit Doctor
</button>
<button
  type="button"
  onClick={() => deleteDoctor(doctor.id)}
>
  Delete Doctor
</button>
            <p><strong>Specialty:</strong> {doctor.specialty}</p>
            <p><strong>Experience:</strong> {doctor.experience}</p>
            <p><strong>Available:</strong> {doctor.availableTime}</p>{editingDoctorId === doctor.id && (
  <div className="edit-doctor-form">

    <h4>Edit Doctor Details</h4>

    <label>Specialty</label>
    <input
      type="text"
      value={editDoctorData.specialty}
      onChange={(e) =>
        setEditDoctorData({
          ...editDoctorData,
          specialty: e.target.value
        })
      }
    />

    <label>Experience</label>
    <input
      type="text"
      value={editDoctorData.experience}
      onChange={(e) =>
        setEditDoctorData({
          ...editDoctorData,
          experience: e.target.value
        })
      }
    />

    <label>Available Time</label>
    <input
      type="text"
      value={editDoctorData.availableTime}
      onChange={(e) =>
        setEditDoctorData({
          ...editDoctorData,
          availableTime: e.target.value
        })
      }
    />

    <button
      type="button"
      onClick={updateDoctor}
    >
      Save Changes
    </button>

    <button
      type="button"
      onClick={() => setEditingDoctorId("")}
    >
      Cancel
    </button>

  </div>
)}
          </div>
        ))}
      </div>
    )}
  </section>
)}


{user.role === "patient" && (
  <section className="notifications-section">
    <h2>My Notifications</h2>

    {notificationsLoading && (
      <p>Loading notifications...</p>
    )}

    {notificationError && (
      <p className="error-message">{notificationError}</p>
    )}

    {!notificationsLoading && notifications.length === 0 && (
      <p>You have no notifications yet.</p>
    )}

    {!notificationsLoading && notifications.map((notification) => (
      <div className="notification-card" key={notification.id}>
        <h3>{notification.title}</h3>

        <p>{notification.message}</p>

        <small>
          Status: {notification.status}
        </small>

        <p>
          {notification.read ? "Read" : "Unread"}
        </p>

        {!notification.read && (
          <button
            onClick={async () => {
              const token = localStorage.getItem("medicareToken");

              try {
                const response = await fetch(
                  `${API_URL}/notifications/${notification.id}/read`,
                  {
                    method: "PATCH",
                    headers: {
                      Authorization: `Bearer ${token}`
                    }
                  }
                );

                const data = await response.json();

                if (!response.ok) {
                  throw new Error(data.message || "Unable to mark notification as read");
                }

                loadNotifications(token);
              } catch (error) {
                setNotificationError(error.message);
              }
            }}
          >
            Mark as Read
          </button>
        )}
      </div>
    ))}
  </section>
)}

        {/* STAGE 16 - PATIENT PROFILE */}

{user.role === "patient" && (
  <section className="booking-section">

    <h2>My Patient Profile</h2>

    <button
      type="button"
      onClick={loadPatientProfile}
    >
      View My Profile
    </button>

    {profileLoading && <p>Loading profile...</p>}

    {patientProfile.email && (
      <form onSubmit={updatePatientProfile}>

        <label>Name</label>
        <input
          type="text"
          value={patientProfile.name}
          readOnly
        />

        <label>Email</label>
        <input
          type="email"
          value={patientProfile.email}
          readOnly
        />

        <label>Phone Number</label>
        <input
          type="text"
          value={patientProfile.phone}
          onChange={(e) =>
            setPatientProfile({
              ...patientProfile,
              phone: e.target.value
            })
          }
        />

        <label>Address</label>
        <textarea
          value={patientProfile.address}
          onChange={(e) =>
            setPatientProfile({
              ...patientProfile,
              address: e.target.value
            })
          }
        />

        <button type="submit">
          Save Profile
        </button>

      </form>
    )}

    {profileMessage && <p>{profileMessage}</p>}

  </section>
)}
        {/* Patient booking form */}
        {user.role === "patient" && (
          <section className="booking-section">
            <h2>Book an Appointment</h2>

            <form onSubmit={bookAppointment}>
              <label>Select Doctor</label>

              <select
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                required
              >
                <option value="">Choose a doctor</option>

                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.name}>
                    {doctor.name} - {doctor.specialty}
                  </option>
                ))}
              </select>

              <label>Select Appointment Date</label>

              <input
                type="date"
                value={date}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              <label>Select Appointment Time</label>

{slotsLoading ? (
  <p>Loading available times...</p>
) : (
  <select
    value={selectedTime}
    onChange={(e) => setSelectedTime(e.target.value)}
    required
  >
    <option value="">Choose an available time</option>

    {availableSlots.map((slot) => (
      <option key={slot} value={slot}>
        {slot}
      </option>
    ))}
  </select>
)}

{!slotsLoading && doctorName && date && availableSlots.length === 0 && (
  <p>No appointment slots are available for this date.</p>
)}

              <button type="submit">
                Book Appointment
              </button>
            </form>
          </section>
        )}

        {/* STAGE 17 - DOCTOR DASHBOARD STATISTICS */}

{user.role === "doctor" && (
  <section className="reports-section">

    <h2>My Dashboard Statistics</h2>

    <div className="reports-grid">

      <div className="report-card">
        <h3>Total Appointments</h3>
        <p>{appointments.length}</p>
      </div>

      <div className="report-card">
        <h3>Pending</h3>
        <p>
          {appointments.filter(
            (a) => a.status === "Pending"
          ).length}
        </p>
      </div>

      <div className="report-card">
        <h3>Confirmed</h3>
        <p>
          {appointments.filter(
            (a) => a.status === "Confirmed"
          ).length}
        </p>
      </div>

      <div className="report-card">
        <h3>Completed</h3>
        <p>
          {appointments.filter(
            (a) => a.status === "Completed"
          ).length}
        </p>
      </div>

    </div>
    <div className="report-card">
  <h3>Active Appointments</h3>
  <p>
    {appointments.filter(
      (a) =>
        a.status === "Pending" ||
        a.status === "Confirmed"
    ).length}
  </p>
</div>

  </section>
)}
        
        <h2>
  {user.role === "doctor"
    ? "My Patient Appointment History"
    : "Appointment Details"}
</h2>
        {/* Stage 12 - Search and Filters */}

<div className="appointment-filters">

  <input
    type="text"
    placeholder="Search patient or doctor..."
    value={searchTerm}
    onChange={(e) => setSearchTerm(e.target.value)}
  />

  <select
    value={statusFilter}
    onChange={(e) => setStatusFilter(e.target.value)}
  >
    <option value="All">All Statuses</option>
    <option value="Pending">Pending</option>
    <option value="Confirmed">Confirmed</option>
    <option value="Completed">Completed</option>
    <option value="Cancelled">Cancelled</option>
  </select>

  <input
    type="date"
    value={dateFilter}
    onChange={(e) => setDateFilter(e.target.value)}
  />

  <button
    type="button"
    onClick={() => {
      setSearchTerm("");
      setStatusFilter("All");
      setDateFilter("");
    }}
  >
    Clear Filters
  </button>

</div>

<p>
  Showing {filteredAppointments.length} of {appointments.length} appointments
</p>

        {filteredAppointments.length === 0 ? (
          <p>No matching appointments found.</p>
        ) : (
          <div className="appointment-list">
            {filteredAppointments.map((appointment) => (
              <div
                className="appointment-item"
                key={appointment.id}
              >
                <p>
                  <strong>Patient:</strong>{" "}
                  {appointment.patientName}
                </p>

                <p>
                  <strong>Doctor:</strong>{" "}
                  {appointment.doctorName}
                </p>

                <p>
                  <strong>Date:</strong>{" "}
                  {appointment.date}
                </p>
                <p>
                  <strong>Time:</strong> {appointment.time || "Not specified"}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  <span className="status-label">
                    {appointment.status || "Pending"}
                  </span>
                </p>

                {(user.role === "doctor" ||
                  user.role === "admin") && (
                  <div className="status-actions">
                    <button
                      onClick={() =>
                        updateStatus(appointment.id, "Confirmed")
                      }
                    >
                      Confirm
                    </button>

                    <button
                      onClick={() =>
                        updateStatus(appointment.id, "Completed")
                      }
                    >
                      Complete
                    </button>

                    <button
                      onClick={() =>
                        updateStatus(appointment.id, "Cancelled")
                      }
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {/* ================================== */}
{/* STAGE 10 - PATIENT RECORDS SECTION */}
{/* ================================== */}

{(user.role === "admin" ||
  user.role === "doctor") && (

  <section className="booking-section">

    <h2>Patient Records Management</h2>

    <p>
      View patient information and manage fictional
      demonstration notes.
    </p>

    {recordsLoading && (
      <p>Loading patient records...</p>
    )}

    {recordMessage && (
      <p className="dashboard-message">
        {recordMessage}
      </p>
    )}

    {/* Add or Edit Demo Note */}

    <h3>
      {editingRecordId
        ? "Edit Demo Note"
        : "Add New Demo Note"}
    </h3>

    <form onSubmit={savePatientRecord}>

      <label>Select Patient</label>

      <select
        value={selectedPatientEmail}
        onChange={(e) =>
          setSelectedPatientEmail(e.target.value)
        }
        required
        disabled={Boolean(editingRecordId)}
      >

        <option value="">
          Choose a patient
        </option>

        {patientRecords.map((patient) => (
          <option
            key={patient.id}
            value={patient.email}
          >
            {patient.name} - {patient.email}
          </option>
        ))}

      </select>

      <label>Demo Note</label>

      <textarea
        placeholder="Enter a fictional demonstration note..."
        value={demoNote}
        onChange={(e) =>
          setDemoNote(e.target.value)
        }
        maxLength={1000}
        rows={5}
        required
      />

      <button
        type="submit"
        disabled={
          savingRecord ||
          !selectedPatientEmail
        }
      >
        {savingRecord
          ? "Saving..."
          : editingRecordId
          ? "Update Demo Note"
          : "Save Demo Note"}
      </button>

      {editingRecordId && (
        <button
          type="button"
          onClick={() => {
            setEditingRecordId("");
            setDemoNote("");
            setRecordMessage("");
          }}
        >
          Cancel Editing
        </button>
      )}

    </form>


    {/* Display Patient Records */}

    <h3>Registered Patients</h3>

    {!recordsLoading &&
      patientRecords.length === 0 && (
        <p>No registered patients found.</p>
      )}

    <div className="appointment-list">

      {patientRecords.map((patient) => (

        <div
          className="appointment-item"
          key={patient.id}
        >

          <h3>{patient.name}</h3>

          <p>
            <strong>Email:</strong>{" "}
            {patient.email}
          </p>

          <h4>Demo Notes</h4>

          {patient.records.length === 0 ? (

            <p>No demo notes available.</p>

          ) : (

            patient.records.map((record) => (

              <div
                key={record.id}
                className="appointment-item"
              >

                <p>
                  <strong>Note:</strong>{" "}
                  {record.demoNote}
                </p>

                <p>
                  <strong>Added by:</strong>{" "}
                  {record.createdBy}
                </p>

                <p>
                  <strong>Last updated:</strong>{" "}
                  {record.updatedAt
                    ? new Date(
                        record.updatedAt
                      ).toLocaleString()
                    : "Not available"}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    editPatientRecord(patient, record)
                  }
                >
                  Edit Demo Note
                </button>

              </div>

            ))

          )}

        </div>

      ))}

    </div>

  </section>

)}

{/* STAGE 11 - APPOINTMENT REPORTS */}

{user.role === "admin" && (
  <section className="reports-section">

    <h2>Appointment Reports & Statistics</h2>

    {reportsLoading && (
      <p>Loading appointment reports...</p>
    )}

    {reportsError && (
      <p className="error-message">
        {reportsError}
      </p>
    )}

    {reports && !reportsLoading && (
      <>

        {/* Statistics Cards */}

        <div className="reports-grid">

          <div className="report-card">
            <h3>Total Appointments</h3>
            <p>{reports.totalAppointments}</p>
          </div>

          <div className="report-card">
            <h3>Pending</h3>
            <p>{reports.statusStatistics.pending}</p>
          </div>

          <div className="report-card">
  <h3>Total Registered Users</h3>
  <p>{registeredUsers.length}</p>
</div>

<div className="report-card">
  <h3>Total Doctors</h3>
  <p>{doctors.length}</p>
</div>

          <div className="report-card">
            <h3>Confirmed</h3>
            <p>{reports.statusStatistics.confirmed}</p>
          </div>

          <div className="report-card">
            <h3>Completed</h3>
            <p>{reports.statusStatistics.completed}</p>
          </div>

          <div className="report-card">
            <h3>Cancelled</h3>
            <p>{reports.statusStatistics.cancelled}</p>
          </div>

        </div>

        {/* Doctor Statistics */}

        <div className="doctor-statistics">

          <h3>Appointments by Doctor</h3>

          {reports.doctorStatistics.length === 0 ? (
            <p>No appointments available.</p>
          ) : (

            reports.doctorStatistics.map((doctor, index) => (

              <div className="doctor-stat-card" key={index}>

                <h4>{doctor.doctorName}</h4>

                <p>
                  Total appointments: {doctor.count}
                </p>

                <div className="report-bar-background">

                  <div
                    className="report-bar"
                    style={{
                      width: `${
                        reports.totalAppointments > 0
                          ? (doctor.count /
                              reports.totalAppointments) * 100
                          : 0
                      }%`
                    }}
                  />

                </div>

              </div>

            ))

          )}

        </div>

      </>
    )}

  </section>
)}
      </main>
    </div>
  );
}

export default App;
