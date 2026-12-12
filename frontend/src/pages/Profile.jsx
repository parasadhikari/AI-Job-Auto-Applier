import { useEffect, useState } from "react";
import axios from "axios";
import "./Profile.css";
import { API_BASE_URL } from "../config/api";

const API = `${API_BASE_URL}/profile`;

const availableRoles = [
  "Full Stack Developer",
  "Software Developer",
  "Frontend Developer",
  "Backend Developer",
  "Software Developer Intern",
  "React Developer",
  "Node.js Developer",
  "Python Developer"
];

function Profile() {
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    qualification: "B.Tech IT",
    graduation_year: 2026,
    experience_years: 0,
    skills: "",
    linkedin_url: "",
    github_url: "",
    portfolio_url: ""
  });

  const [preferences, setPreferences] = useState({
    preferred_roles: availableRoles.slice(0, 5),
    preferred_locations: "Delhi NCR, Remote",
    job_types: ["Full-time", "Internship"],
    max_experience: 1,
    expected_salary: "",
    remote_allowed: true
  });

  const [resume, setResume] = useState(null);
  const [uploadedResume, setUploadedResume] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Load existing profile and preferences
  useEffect(() => {
    async function loadData() {
      try {
        const [profileRes, preferencesRes] =
          await Promise.all([
            axios.get(API),
            axios.get(`${API}/preferences`)
          ]);

        if (profileRes.data.data) {
          const data = profileRes.data.data;

          setProfile((previous) =>
            Object.fromEntries(
              Object.keys(previous).map((key) => [
                key,
                data[key] ?? ""
              ])
            )
          );

          setUploadedResume(data.resume_path || "");
        }

        if (preferencesRes.data.data) {
          const data = preferencesRes.data.data;

          const parseList = (value) =>
            Array.isArray(value)
              ? value
              : JSON.parse(value || "[]");

          setPreferences({
            preferred_roles: parseList(
              data.preferred_roles
            ),

            preferred_locations: parseList(
              data.preferred_locations
            ).join(", "),

            job_types: parseList(data.job_types),

            max_experience: data.max_experience,

            expected_salary:
              data.expected_salary ?? "",

            remote_allowed:
              Boolean(data.remote_allowed)
          });
        }

      } catch (error) {
        console.error(error);
        setIsError(true);
        setMessage("Failed to load profile");

      } finally {
        setInitialLoading(false);
      }
    }

    loadData();
  }, []);

  // Handle profile inputs
  const handleProfileChange = (e) => {
    const { name, value } = e.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // Handle preferences
  const handlePreferenceChange = (e) => {
    const { name, value, type, checked } = e.target;

    setPreferences((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  // Select or remove job roles
  const toggleRole = (role) => {
    setPreferences((previous) => ({
      ...previous,

      preferred_roles:
        previous.preferred_roles.includes(role)
          ? previous.preferred_roles.filter(
              (item) => item !== role
            )
          : [...previous.preferred_roles, role]
    }));
  };

  // Select job type
  const toggleJobType = (type) => {
    setPreferences((previous) => ({
      ...previous,

      job_types: previous.job_types.includes(type)
        ? previous.job_types.filter(
            (item) => item !== type
          )
        : [...previous.job_types, type]
    }));
  };

  // Handle resume selection
  const handleResumeChange = (e) => {
    const file = e.target.files[0];

    if (!file) {
      setResume(null);
      return;
    }

    if (
      file.type !== "application/pdf" ||
      file.size > 5 * 1024 * 1024
    ) {
      setResume(null);
      e.target.value = "";
      setIsError(true);
      setMessage("Select a PDF smaller than 5 MB");
      return;
    }

    setResume(file);
    setMessage("");
  };

  // Save everything
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      preferences.preferred_roles.length === 0 ||
      preferences.job_types.length === 0
    ) {
      setIsError(true);
      setMessage("Select at least one role and job type");
      return;
    }

    setLoading(true);
    setMessage("");
    setIsError(false);

    let stage = "profile";

    try {
      // Save profile
      await axios.post(API, profile);

      // Upload resume if selected
      if (resume) {
        stage = "resume";

        const formData = new FormData();
        formData.append("resume", resume);

        const uploadRes = await axios.post(
          `${API}/resume`,
          formData
        );

        setUploadedResume(
          uploadRes.data.resumePath
        );

        setResume(null);
      }

      // Save job preferences
      stage = "job preferences";

      await axios.post(`${API}/preferences`, {
        ...preferences,

        preferred_locations:
          preferences.preferred_locations
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
      });

      setMessage(
        "Profile and job preferences saved successfully!"
      );

    } catch (error) {
      console.error(error);
      setIsError(true);

      setMessage(
        `Failed to save ${stage}: ` +
        (error.response?.data?.message ||
          "Please try again. Earlier steps may already be saved.")
      );

    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return <p className="loading">Loading profile...</p>;
  }

  return (
    <div className="profile-page">

      <header className="profile-header">
        <h1>My Profile</h1>
        <p>
          Manage your professional information
          and job preferences.
        </p>
      </header>

      <form onSubmit={handleSubmit}>

        {/* Personal information */}
        <section className="profile-card">
          <h2>Personal Information</h2>

          <div className="form-grid">

            <div className="form-group">
              <label htmlFor="name">Full Name *</label>
              <input
                id="name"
                name="name"
                value={profile.name}
                onChange={handleProfileChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <input
                id="email"
                type="email"
                name="email"
                value={profile.email}
                onChange={handleProfileChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleProfileChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="qualification">
                Qualification
              </label>
              <input
                id="qualification"
                name="qualification"
                value={profile.qualification}
                onChange={handleProfileChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="graduation_year">
                Graduation Year
              </label>
              <input
                id="graduation_year"
                type="number"
                name="graduation_year"
                min="1900"
                max="2100"
                value={profile.graduation_year}
                onChange={handleProfileChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="experience_years">
                Experience (Years)
              </label>
              <input
                id="experience_years"
                type="number"
                name="experience_years"
                min="0"
                max="99"
                step="0.1"
                value={profile.experience_years}
                onChange={handleProfileChange}
              />
            </div>

          </div>

          <div className="form-group">
            <label htmlFor="skills">Technical Skills</label>

            <textarea
              id="skills"
              name="skills"
              rows="4"
              placeholder="React.js, Node.js, MySQL..."
              value={profile.skills}
              onChange={handleProfileChange}
            />
          </div>

        </section>

        {/* Professional links */}
        <section className="profile-card">
          <h2>Professional Links</h2>

          <div className="form-group">
            <label htmlFor="linkedin_url">
              LinkedIn Profile
            </label>
            <input
              id="linkedin_url"
              type="url"
              name="linkedin_url"
              value={profile.linkedin_url}
              onChange={handleProfileChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="github_url">GitHub Profile</label>
            <input
              id="github_url"
              type="url"
              name="github_url"
              value={profile.github_url}
              onChange={handleProfileChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="portfolio_url">
              Portfolio Website
            </label>
            <input
              id="portfolio_url"
              type="url"
              name="portfolio_url"
              value={profile.portfolio_url}
              onChange={handleProfileChange}
            />
          </div>
        </section>

        {/* Resume upload */}
        <section className="profile-card">
          <h2>Resume</h2>

          <div className="upload-box">
            <h3>Upload Your Resume</h3>
            <p>PDF format only. Maximum 5 MB.</p>

            <input
              type="file"
              accept=".pdf,application/pdf"
              aria-label="Upload resume"
              onChange={handleResumeChange}
            />

            {resume && (
              <p className="file-success">
                Selected: {resume.name}
              </p>
            )}

            {uploadedResume && (
              <p className="file-success">
                ✓ Resume already uploaded
              </p>
            )}
          </div>
        </section>

        {/* Job preferences */}
        <section className="profile-card">
          <h2>Job Preferences</h2>

          <div className="form-group">
            <label>Preferred Job Roles</label>

            <div className="role-options">
              {availableRoles.map((role) => (
                <button
                  type="button"
                  key={role}
                  aria-pressed={
                    preferences.preferred_roles.includes(role)
                  }
                  className={
                    preferences.preferred_roles.includes(role)
                      ? "role-button selected"
                      : "role-button"
                  }
                  onClick={() => toggleRole(role)}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="preferred_locations">
              Preferred Locations
            </label>

            <input
              id="preferred_locations"
              name="preferred_locations"
              value={preferences.preferred_locations}
              onChange={handlePreferenceChange}
              placeholder="Delhi, Noida, Gurgaon, Remote"
              required
            />

            <small>Separate locations using commas.</small>
          </div>

          <div className="form-group">
            <label>Job Type</label>

            <div className="checkbox-group">
              {["Full-time", "Internship", "Part-time"].map(
                (type) => (
                  <label key={type}>
                    <input
                      type="checkbox"
                      checked={
                        preferences.job_types.includes(type)
                      }
                      onChange={() => toggleJobType(type)}
                    />
                    {type}
                  </label>
                )
              )}
            </div>
          </div>

          <div className="form-grid">

            <div className="form-group">
              <label htmlFor="max_experience">
                Maximum Required Experience
              </label>

              <input
                id="max_experience"
                type="number"
                name="max_experience"
                min="0"
                max="50"
                value={preferences.max_experience}
                onChange={handlePreferenceChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="expected_salary">
                Expected Monthly Salary (₹)
              </label>

              <input
                id="expected_salary"
                type="number"
                name="expected_salary"
                min="0"
                placeholder="Optional"
                value={preferences.expected_salary}
                onChange={handlePreferenceChange}
              />
            </div>

          </div>

          <label className="remote-checkbox">
            <input
              type="checkbox"
              name="remote_allowed"
              checked={preferences.remote_allowed}
              onChange={handlePreferenceChange}
            />
            Include remote opportunities
          </label>

        </section>

        <button
          className="save-button"
          type="submit"
          disabled={loading}
        >
          {loading ? "Saving..." : "Save Profile"}
        </button>

        {message && (
          <div
            role="status"
            className={
              isError ? "message error" : "message success"
            }
          >
            {message}
          </div>
        )}

      </form>
    </div>
  );
}

export default Profile;