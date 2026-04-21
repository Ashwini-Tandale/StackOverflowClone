import jwt from "jsonwebtoken";
const auth = (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header) {
      return res.status(401).json({ message: "Authorization header missing" });
    }
    const token = header.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "Token missing" });
    }
    let decodedata = jwt.verify(token, process.env.JWT_SECRET);
    req.userid = decodedata?.id != null ? String(decodedata.id) : undefined;
    next();
  } catch (error) {
    console.log(error);
    if (error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired" });
    }
    return res.status(401).json({ message: "Invalid token" });
  }
};
export default auth