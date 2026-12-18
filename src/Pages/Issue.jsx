import { useState } from "react";

function Issue() {
  const [name, setName] = useState("");
  const [course, setCourse] = useState("");

  const handleIssue = () => {
    alert("Certificate Issued on Blockchain (Demo)");
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2>Issue Certificate</h2>
        <p>Create a new blockchain-verified certificate for a student</p>
      </div>

      <div className="card">
        <div className="form-group">
          <label htmlFor="studentName">Student Name</label>
          <input
            id="studentName"
            type="text"
            placeholder="Enter student name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="course">Course</label>
          <input
            id="course"
            type="text"
            placeholder="Enter course name"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
          />
        </div>

        <button className="btn btn-primary btn-full" onClick={handleIssue}>
          Issue Certificate
        </button>
      </div>
    </div>
  );
}

export default Issue;
