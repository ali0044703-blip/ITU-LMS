
import { supabase } from "./supabase.js";

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentRole = null;

let courses = [];
let assignments = [];
let completedIds = new Set();
let courseOfferings = [];

let activePage = "dashboard";
let assignmentFilter = "all";
let toastTimer;


// GENERAL FUNCTIONS

function checkError(result) {
  if (result.error) throw result.error;
  return result.data;
}

function toast(message, isError = false) {
  const box = $("toast");

  box.textContent = message;
  box.className = `toast show${isError ? " error" : ""}`;

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    box.className = "toast";
  }, 3200);
}

function friendlyError(error) {
  const message = error.message || "";

  if (message.includes("already registered"))
    return "This email already has an account. Please sign in.";

  if (message.includes("Invalid login credentials"))
    return "Email or password is incorrect.";

  if (message.includes("Password should be"))
    return "Choose a password with at least 6 characters.";

  if (message.includes("Failed to fetch"))
    return "Network error. Check your internet connection.";

  return message || "Something went wrong. Please try again.";
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function dateText(value) {
  if (!value) return "No deadline";

  return new Date(`${value}T00:00:00`).toLocaleDateString(
    "en",
    { day: "numeric", month: "short", year: "numeric" }
  );
}

function dateParts(value) {
  if (!value) return ["—", "—"];

  const date = new Date(`${value}T00:00:00`);

  return [
    date.toLocaleDateString("en", { day: "2-digit" }),
    date.toLocaleDateString("en", { month: "short" })
  ];
}

function courseInitials(name = "Course") {
  return name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]).join("").toUpperCase();
}

function isOverdue(item) {
  return item.deadline &&
    item.deadline < new Date().toISOString().slice(0, 10);
}


// ROLE-BASED UI

function applyRoleUI() {
  $("add-course-btn").classList.toggle(
    "hidden",
    currentRole !== "admin"
  );

  $("add-assignment-btn").classList.toggle(
    "hidden",
    currentRole !== "teacher"
  );
}


// AUTH SCREEN

function showAuth() {
  $("login-form").classList.remove("hidden");
  $("register-form").classList.add("hidden");

  $("auth-title").textContent = "Welcome back";

  $("auth-subtitle").textContent =
    "Sign in to continue to your learning space.";

  $("auth-switch-text").textContent = "";
  $("auth-switch").classList.add("hidden");
}


// LOGIN

$("login-form").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("login-form").querySelector("button[type=submit]");

  button.disabled = true;

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: $("login-email").value.trim(),
      password: $("login-password").value
    });

    if (error) throw error;

  } catch (error) {
    toast(friendlyError(error), true);

  } finally {
    button.disabled = false;
  }
});


// LOGOUT

$("logout-btn").addEventListener("click", async () => {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

  } catch (error) {
    toast(friendlyError(error), true);
  }
});


// AUTHENTICATION STATE

supabase.auth.onAuthStateChange((event, session) => {
  setTimeout(async () => {
    currentUser = session?.user || null;

    if (currentUser) {

      $("auth-screen").classList.add("hidden");
      $("app-screen").classList.remove("hidden");

      const name =
        currentUser.user_metadata?.full_name ||
        currentUser.email.split("@")[0];

      $("user-name").textContent = name;
      $("user-email").textContent = currentUser.email;

      $("user-avatar").textContent =
        name[0].toUpperCase();

      $("welcome-heading").textContent =
        `Welcome, ${name.split(" ")[0]}.`;

      $("today-date").textContent =
        new Date().toLocaleDateString("en", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric"
        });

      // GET USER ROLE

      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", currentUser.id)
          .single();

        if (error) throw error;

        currentRole = profile.role;

        applyRoleUI();

        await loadData();

        navigate("dashboard");

      } catch (error) {
        console.error(error);

        toast("Could not load your account role.", true);

        await supabase.auth.signOut();
      }

    } else {

      currentRole = null;

      courses = [];
      assignments = [];
      completedIds = new Set();

      applyRoleUI();

      $("app-screen").classList.add("hidden");
      $("auth-screen").classList.remove("hidden");

      showAuth();
    }

  }, 0);
});


// LOAD DATABASE DATA

async function loadData() {
  try {

    const [
      courseResult,
      assignmentResult,
      completionResult
    ] = await Promise.all([

      supabase
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("assignments")
        .select("*")
        .order("deadline", { ascending: true }),

      supabase
        .from("completions")
        .select("assignment_id")
        .eq("user_id", currentUser.id)

    ]);

    const courseData = checkError(courseResult);
    const assignmentData = checkError(assignmentResult);
    const completionData = checkError(completionResult);
   let offeringQuery = supabase
    .from("course_offerings")
    .select("*");

// Teachers only see their assigned classes
if (currentRole === "teacher") {
    offeringQuery = offeringQuery.eq(
        "teacher_id",
        currentUser.id
    );
}

// Students do not create assignments
if (currentRole === "student") {
    offeringQuery = offeringQuery.eq(
        "id",
        "00000000-0000-0000-0000-000000000000"
    );
}

const offeringResult = await offeringQuery;

const offeringData = checkError(offeringResult);

courseOfferings = offeringData;
    courses = courseData.map(item => ({
      id: item.id,
      name: item.name,
      code: item.code,
      instructor: item.instructor,
      description: item.description,
      ownerUid: item.owner_id
    }));

    assignments = assignmentData.map(item => ({
    id: item.id,
    title: item.title,
    courseId: item.course_id,
    offeringId: item.offering_id,
    description: item.description,
    deadline: item.deadline,
    ownerUid: item.owner_id
}));

    completedIds = new Set(
      completionData.map(item => item.assignment_id)
    );

    renderAll();

  } catch (error) {
    console.error(error);

    toast(
      "Could not load data. Check Supabase tables and RLS policies.",
      true
    );
  }
}


// RENDER ALL

function renderAll() {
  renderDashboard();
  renderCourses();
  renderAssignments();
}


// NAVIGATION

function navigate(page) {
  activePage = page;

  ["dashboard", "courses", "assignments"].forEach(name => {

    $(`${name}-page`).classList.toggle(
      "hidden",
      name !== page
    );

    document.querySelector(`[data-page="${name}"]`)
      .classList.toggle("active", name === page);

  });

  $("breadcrumb-current").textContent =
    page[0].toUpperCase() + page.slice(1);

  $("sidebar").classList.remove("open");
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.go);
  });
});

$("menu-toggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});


// DASHBOARD

function renderDashboard() {

  const pending = assignments.filter(
    item => !completedIds.has(item.id)
  );

  const today = new Date().toISOString().slice(0, 10);

  const upcoming = pending.filter(item =>
    item.deadline && item.deadline >= today
  );

  $("stat-courses").textContent = courses.length;
  $("stat-assignments").textContent = assignments.length;
  $("stat-completed").textContent = completedIds.size;
  $("stat-upcoming").textContent = upcoming.length;

  $("dashboard-courses").innerHTML =

    courses.slice(0, 4).map(course => `
      <div class="mini-course">

        <div class="course-monogram">
          ${escapeHTML(courseInitials(course.name))}
        </div>

        <div>
          <strong>${escapeHTML(course.name)}</strong>

          <span>
            ${escapeHTML(course.code)} ·
            ${escapeHTML(course.instructor)}
          </span>
        </div>

        <button
          class="mini-open"
          data-detail="${course.id}"
          aria-label="View course">
          ›
        </button>

      </div>
    `).join("") ||

    `<div class="empty-state">
      <strong>No courses yet</strong>
      Add a course to get started.
    </div>`;

  $("dashboard-deadlines").innerHTML =

    upcoming.slice(0, 4).map(item => {

      const [day, month] = dateParts(item.deadline);

      const course = courses.find(
        c => c.id === item.courseId
      );

      return `
        <div class="deadline-item">

          <div class="deadline-date">
            ${day}
            <small>${month}</small>
          </div>

          <div>
            <strong>${escapeHTML(item.title)}</strong>

            <span>
              ${escapeHTML(course?.code || "Course")} ·
              ${dateText(item.deadline)}
            </span>
          </div>

        </div>
      `;

    }).join("") ||

    `<div class="empty-state">
      <strong>All caught up</strong>
      No upcoming assignments to show.
    </div>`;
}


// COURSES

function renderCourses() {

  const search = $("course-search").value
    .toLowerCase()
    .trim();

  const visible = courses.filter(course =>
    `${course.name} ${course.code} ${course.instructor}`
      .toLowerCase()
      .includes(search)
  );

  $("course-count").textContent =
    `${visible.length} course${visible.length === 1 ? "" : "s"}`;

  $("courses-grid").innerHTML =

    visible.map(course => `

      <article class="course-card">

        <div class="course-card-top">

          <div class="course-monogram">
            ${escapeHTML(courseInitials(course.name))}
          </div>

          <span class="course-code">
            ${escapeHTML(course.code)}
          </span>

        </div>

        <h3>${escapeHTML(course.name)}</h3>

        <div class="instructor">
          Instructor · ${escapeHTML(course.instructor)}
        </div>

        <p>${escapeHTML(course.description)}</p>

        <div class="course-card-actions">

          <button data-detail="${course.id}">
            View details
          </button>

          ${currentRole === "admin" ? `

            <button data-edit-course="${course.id}">
              Edit
            </button>

            <button
              class="danger"
              data-delete-course="${course.id}">
              Delete
            </button>

          ` : ""}

        </div>

      </article>

    `).join("") ||

    `<div class="empty-state" style="grid-column:1/-1">
      <strong>No courses found</strong>
      Try another search.
    </div>`;
}


// ASSIGNMENTS

function renderAssignments() {

  const visible = assignments.filter(item => {

    const done = completedIds.has(item.id);

    return assignmentFilter === "all" ||
      (assignmentFilter === "completed" && done) ||
      (assignmentFilter === "pending" && !done);

  });

  $("assignments-list").innerHTML =

    visible.map(item => {

      const done = completedIds.has(item.id);

      const course = courses.find(
        c => c.id === item.courseId
      );

      return `

        <article class="assignment-card">

          <input
            class="assignment-check"
            type="checkbox"
            data-complete="${item.id}"
            ${done ? "checked" : ""}
            aria-label="Mark ${escapeHTML(item.title)} completed"
          >

          <div class="assignment-main">

            <h3>${escapeHTML(item.title)}</h3>

            <p>${escapeHTML(item.description)}</p>

            <div class="assignment-meta">

              <span>
                ${escapeHTML(course?.code || "Course")}
              </span>

              <span>
                Due ${dateText(item.deadline)}
              </span>

              ${isOverdue(item) && !done
                ? `<span style="color:#b65d55">Overdue</span>`
                : ""}

            </div>

          </div>

          <span class="assignment-status ${done ? "done" : ""}">
            ${done ? "Completed" : "Pending"}
          </span>

          ${currentRole === "teacher" ||
            currentRole === "admin" ? `

            ${item.ownerUid === currentUser.id ||
              currentRole === "admin" ? `

              <div class="assignment-actions">

                <button data-edit-assignment="${item.id}">
                  Edit
                </button>

                <button data-delete-assignment="${item.id}">
                  Delete
                </button>

              </div>

            ` : ""}

          ` : ""}

        </article>

      `;

    }).join("") ||

    `<div class="empty-state">
      <strong>Nothing to display</strong>
      There are no assignments in this view.
    </div>`;
}


// SEARCH AND FILTERS

$("course-search").addEventListener("input", renderCourses);

document.querySelectorAll("[data-filter]").forEach(button => {

  button.addEventListener("click", () => {

    assignmentFilter = button.dataset.filter;

    document.querySelectorAll("[data-filter]").forEach(item => {

      item.classList.toggle("active", item === button);

    });

    renderAssignments();

  });

});


// COURSE DIALOG

function openCourseDialog(course = null) {

  if (currentRole !== "admin") {
    toast("Only Admin can manage courses.", true);
    return;
  }

  $("course-form").reset();

  $("course-id").value = course?.id || "";

  $("course-dialog-title").textContent =
    course ? "Edit course" : "Add a course";

  if (course) {

    $("course-name").value = course.name;
    $("course-code").value = course.code;
    $("course-instructor").value = course.instructor;
    $("course-description").value = course.description;

  }

  $("course-dialog").showModal();
}


// ASSIGNMENT DIALOG

function openAssignmentDialog(item = null) {

  if (currentRole !== "teacher" && currentRole !== "admin") {
    toast("You are not allowed to manage assignments.", true);
    return;
  }

  if (!courses.length) {
    toast("No courses are available yet.", true);
    return;
  }

  $("assignment-form").reset();

  $("assignment-id").value = item?.id || "";

  $("assignment-dialog-title").textContent =
    item ? "Edit assignment" : "Add an assignment";

 $("assignment-course").innerHTML =

    '<option value="">Choose a class</option>' +

    courseOfferings.map(offering => {

        const course = courses.find(
            c => c.id === offering.course_id
        );

        if (!course) return "";

        return `
            <option value="${offering.id}">
                ${escapeHTML(course.code)} -
                ${escapeHTML(course.name)}
                (Semester ${offering.semester},
                Section ${escapeHTML(offering.section)})
            </option>
        `;

    }).join("");

  if (item) {

    $("assignment-title").value = item.title;
    $("assignment-course").value = item.offeringId || "";
    $("assignment-description").value = item.description;
    $("assignment-deadline").value = item.deadline;

  }

  $("assignment-dialog").showModal();
}


// OPEN DIALOG BUTTONS

$("add-course-btn").addEventListener("click", () => {
  openCourseDialog();
});

$("add-assignment-btn").addEventListener("click", () => {
  openAssignmentDialog();
});

document.querySelectorAll("[data-close]").forEach(button => {

  button.addEventListener("click", () => {

    $(button.dataset.close).close();

  });

});


// SAVE COURSE

$("course-form").addEventListener("submit", async event => {

  event.preventDefault();

  if (currentRole !== "admin") {
    toast("Only Admin can add or edit courses.", true);
    return;
  }

  const id = $("course-id").value;

  const data = {

    name: $("course-name").value.trim(),

    code: $("course-code").value.trim().toUpperCase(),

    instructor: $("course-instructor").value.trim(),

    description: $("course-description").value.trim()

  };

  try {

    if (id) {

      const result = await supabase
        .from("courses")
        .update(data)
        .eq("id", id);

      checkError(result);

      toast("Course updated.");

    } else {

      const result = await supabase
        .from("courses")
        .insert({
          ...data,
          owner_id: currentUser.id
        });

      checkError(result);

      toast("Course added successfully.");

    }

    $("course-dialog").close();

    await loadData();

  } catch (error) {

    toast(friendlyError(error), true);

  }

});


// SAVE ASSIGNMENT

$("assignment-form").addEventListener("submit", async event => {

  event.preventDefault();

  if (currentRole !== "teacher" && currentRole !== "admin") {
    toast("You are not allowed to manage assignments.", true);
    return;
  }

  const id = $("assignment-id").value;

const offeringId = $("assignment-course").value;

const selectedOffering = courseOfferings.find(
    offering => offering.id === offeringId
);

if (!selectedOffering) {
    toast("Please select a valid course offering.", true);
    return;
}

const data = {

    title: $("assignment-title").value.trim(),

    course_id: selectedOffering.course_id,

    offering_id: offeringId,

    description: $("assignment-description").value.trim(),

    deadline: $("assignment-deadline").value

};

  try {

    if (id) {

      const result = await supabase
        .from("assignments")
        .update(data)
        .eq("id", id);

      checkError(result);

      toast("Assignment updated.");

    } else {

      const result = await supabase
        .from("assignments")
        .insert({
          ...data,
          owner_id: currentUser.id
        });

      checkError(result);

      toast("Assignment created.");

    }

    $("assignment-dialog").close();

    await loadData();

  } catch (error) {

    toast(friendlyError(error), true);

  }

});


// COURSE DETAILS, EDIT AND DELETE

document.addEventListener("click", async event => {

  const detail = event.target.closest("[data-detail]");

  if (detail) {

    const course = courses.find(
      c => c.id === detail.dataset.detail
    );

    if (!course) return;

    const related = assignments.filter(
      a => a.courseId === course.id
    );

    $("detail-course-name").textContent = course.name;

    $("course-detail-content").innerHTML = `

      <div class="detail-code">
        ${escapeHTML(course.code)}
      </div>

      <p class="detail-description">
        ${escapeHTML(course.description)}
      </p>

      <div class="detail-line">
        <strong>Instructor</strong>
        ${escapeHTML(course.instructor)}
      </div>

      <div class="detail-line">
        <strong>Assignments</strong>
        ${related.length}
      </div>

    `;

    $("course-detail-dialog").showModal();

  }


  // EDIT COURSE

  const editCourse = event.target.closest("[data-edit-course]");

  if (editCourse) {

    if (currentRole !== "admin") return;

    const course = courses.find(
      c => c.id === editCourse.dataset.editCourse
    );

    if (course) openCourseDialog(course);

  }


  // DELETE COURSE

  const deleteCourse = event.target.closest("[data-delete-course]");

  if (deleteCourse) {

    if (currentRole !== "admin") return;

    const course = courses.find(
      c => c.id === deleteCourse.dataset.deleteCourse
    );

    if (
      course &&
      confirm(`Delete ${course.name}? Its assignments may also be affected.`)
    ) {

      try {

        const result = await supabase
          .from("courses")
          .delete()
          .eq("id", course.id);

        checkError(result);

        toast("Course deleted.");

        await loadData();

      } catch (error) {

        toast(friendlyError(error), true);

      }

    }

  }


  // EDIT ASSIGNMENT

  const editAssignment = event.target.closest("[data-edit-assignment]");

  if (editAssignment) {

    const item = assignments.find(
      a => a.id === editAssignment.dataset.editAssignment
    );

    if (item) openAssignmentDialog(item);

  }


  // DELETE ASSIGNMENT

  const deleteAssignment = event.target.closest("[data-delete-assignment]");

  if (deleteAssignment) {

    const item = assignments.find(
      a => a.id === deleteAssignment.dataset.deleteAssignment
    );

    if (
      item &&
      confirm(`Delete assignment "${item.title}"?`)
    ) {

      try {

        const result = await supabase
          .from("assignments")
          .delete()
          .eq("id", item.id);

        checkError(result);

        toast("Assignment deleted.");

        await loadData();

      } catch (error) {

        toast(friendlyError(error), true);

      }

    }

  }

});


// COMPLETE OR UNCOMPLETE ASSIGNMENT

document.addEventListener("change", async event => {

  const checkbox = event.target.closest("[data-complete]");

  if (!checkbox) return;

  if (!currentUser || currentRole !== "student") {
    checkbox.checked = !checkbox.checked;
    toast("Only students can update completion status.", true);
    return;
  }

  const assignmentId = checkbox.dataset.complete;

  try {

    if (checkbox.checked) {

      const result = await supabase
        .from("completions")
        .insert({
          assignment_id: assignmentId,
          user_id: currentUser.id
        });

      checkError(result);

      completedIds.add(assignmentId);

      toast("Marked as completed. Great work!");

    } else {

      const result = await supabase
        .from("completions")
        .delete()
        .eq("assignment_id", assignmentId)
        .eq("user_id", currentUser.id);

      checkError(result);

      completedIds.delete(assignmentId);

      toast("Marked as pending.");

    }

    renderAll();

  } catch (error) {

    checkbox.checked = !checkbox.checked;

    toast(friendlyError(error), true);

  }

});
