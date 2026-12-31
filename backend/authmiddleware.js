
const jwt = require("jsonwebtoken");

function verifyToken(req, res, next) {
  try {
    // Check authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Please log in first"
      });
    }

    // Extract token
    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        message: "Authentication token is missing"
      });
    }

    // Check JWT secret
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured");

      return res.status(500).json({
        message: "Authentication service is unavailable"
      });
    }

    // Verify token
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // Validate user information
    const allowedRoles = ["admin", "doctor", "patient"];

    if (
      !decoded.id ||
      !decoded.email ||
      !decoded.name ||
      !allowedRoles.includes(decoded.role)
    ) {
      return res.status(401).json({
        message: "Invalid login information"
      });
    }

    req.user = decoded;

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired login session"
    });
  }
}

module.exports = verifyToken;
