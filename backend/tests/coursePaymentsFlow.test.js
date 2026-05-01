const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const Course = require('../models/Course');
const Payment = require('../models/Payment');
const User = require('../models/User');

const createUserWithToken = async (role, overrides = {}) => {
  const user = await User.create({
    name: overrides.name || `${role} user`,
    email: overrides.email || `${role}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@test.local`,
    password: overrides.password || 'password',
    role
  });

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);
  return { user, token };
};

describe('Course payments API flow', () => {
  test('student creates pending payment and is not enrolled', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Paid Course',
      description: 'Paid course description',
      category: 'Testing',
      level: 'Beginner',
      price: 1000,
      createdBy: mentor._id,
      lectures: [{ title: 'Intro', order: 1 }]
    });

    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: String(course._id) });

    expect(res.status).toBe(201);
    expect(res.body.payment.status).toBe('pending');
    expect(res.body.payment.transactionId).toMatch(/TXN-COURSE-/);
    expect(res.body.course.title).toBe('Paid Course');

    const paymentRow = await Payment.findOne({ courseId: course._id, studentId: student._id }).lean();
    expect(paymentRow).toBeTruthy();
    expect(paymentRow.status).toBe('pending');

    const updatedCourse = await Course.findById(course._id).lean();
    expect(updatedCourse.enrolledStudents || []).toHaveLength(0);

    const embedded = (updatedCourse.payments || []).find((p) => String(p.studentId) === String(student._id));
    expect(embedded).toBeTruthy();
    expect(String(embedded.status)).toBe('pending');
  });

  test('mentor sees pending payments and can approve (confirm + enroll)', async () => {
    const { user: mentor, token: mentorToken } = await createUserWithToken('mentor');
    const { user: otherMentor, token: otherMentorToken } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Mentor Owned Paid Course',
      description: 'Paid course description',
      category: 'Payments',
      level: 'Intermediate',
      price: 2000,
      createdBy: mentor._id,
      lectures: [{ title: 'Intro', order: 1 }]
    });

    const createRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: String(course._id) });

    expect(createRes.status).toBe(201);

    const listResOther = await request(app)
      .get('/api/payments/pending')
      .set('Authorization', `Bearer ${otherMentorToken}`);

    expect(listResOther.status).toBe(200);
    expect(listResOther.body).toHaveLength(0);

    const listRes = await request(app)
      .get('/api/payments/pending')
      .set('Authorization', `Bearer ${mentorToken}`);

    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    expect(listRes.body.length).toBe(1);
    expect(listRes.body[0].status).toBe('pending');
    expect(listRes.body[0].course.title).toBe('Mentor Owned Paid Course');
    expect(listRes.body[0].student.name).toBeTruthy();

    const paymentId = listRes.body[0]._id;

    const approveRes = await request(app)
      .put(`/api/payments/${paymentId}/approve`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({});

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.payment.status).toBe('confirmed');
    expect(approveRes.body.payment.confirmedAt).toBeTruthy();

    const paymentRow = await Payment.findById(paymentId).lean();
    expect(paymentRow.status).toBe('confirmed');

    const updatedCourse = await Course.findById(course._id).lean();
    const enrolled = (updatedCourse.enrolledStudents || []).some((e) => String(e.studentId || e) === String(student._id));
    expect(enrolled).toBe(true);

    const embedded = (updatedCourse.payments || []).find((p) => String(p.studentId) === String(student._id));
    expect(embedded).toBeTruthy();
    expect(String(embedded.status)).toBe('confirmed');
  });
});
