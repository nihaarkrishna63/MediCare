
import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/api";

function App() {
  const [page, setPage] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [user, setUser] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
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

  // Check whether a user is already logged in
  useEffect(() => {
    const token = localStorage.getItem("medicareToken");

    if (token) {
      loadDashboard(token);
    }
  }, []);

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
          date
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Booking failed");
      }

      setMessage("Appointment booked successfully!");
      setDoctorName("");
      setDate("");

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

  // Logout
  function logout() {
    localStorage.removeItem("medicareToken");
    setUser(null);
    setAppointments([]);
    setDoctors([]);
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

        {message && <p className="dashboard-message">{message}</p>}

        <div className="dashboard-card">
          <h3>Total Appointments</h3>
          <h2>{appointments.length}</h2>
        </div>

        
{/* ADMIN DOCTOR MANAGEMENT */}
{user.role === "admin" && (
  <section className="booking-section">
    <h2>Doctor Management</h2>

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
            <p><strong>Specialty:</strong> {doctor.specialty}</p>
            <p><strong>Experience:</strong> {doctor.experience}</p>
            <p><strong>Available:</strong> {doctor.availableTime}</p>
          </div>
        ))}
      </div>
    )}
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

              <button type="submit">
                Book Appointment
              </button>
            </form>
          </section>
        )}

        <h2>Appointment Details</h2>

        {appointments.length === 0 ? (
          <p>No appointments found.</p>
        ) : (
          <div className="appointment-list">
            {appointments.map((appointment) => (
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
      </main>
    </div>
  );
}

export default App;
