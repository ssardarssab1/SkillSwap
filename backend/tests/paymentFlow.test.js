const request = require('supertest');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const app = require('../app');
const Project = require('../models/Project');
const User = require('../models/User');
const { env } = require('../config/env');
const { buildSecureHash } = require('../utils/jazzcash');

const createUserWithToken = async (role, overrides = {}) => {
  const user = await User.create({
    name: overrides.name || `${role} user`,
    email: overrides.email || `${role}-${Date.now()}@test.local`,
    password: overrides.password || 'password',
    role,
    expertise: overrides.expertise || []
  });

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);
  return { user, token };
};

describe('Payment flow endpoints', () => {
  test('Client can complete demo payment after approval through the payment API', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const { user: mentor } = await createUserWithToken('mentor');

    const project = await Project.create({
      title: 'Test Project',
      description: 'Payment flow',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Awaiting Payment',
      budget: '5000'
    });

    const res = await request(app)
      .post(`/api/payment/pay/${project._id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        paymentMethod: 'credit_card',
        billingEmail: 'client@test.local',
        cardLast4: '4242'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toMatch(/payment completed successfully/i);
    expect(res.body.project.status).toBe('Approved - Awaiting Payment');
    expect(res.body.project.paymentVerified).toBe(false);
    expect(res.body.project.paymentStatus).toBe('paid');
    expect(res.body.project.payment.status).toBe('Completed');
    expect(res.body.project.payment.escrowStatus).toBe('Held');
    expect(res.body.project.transactionId || res.body.project.payment?.transactionId).toBeTruthy();
    expect(res.body.project.paymentDate || res.body.project.payment?.paidAt).toBeTruthy();
    expect(res.body.project.paymentLogs.at(-1).status).toBe('success');
    expect(res.body.payment.filesUnlocked).toBe(false);
  });

  test('Mentor can confirm payment and complete the project after client payment is recorded', async () => {
    const { user: client } = await createUserWithToken('client');
    const { user: mentor, token: mentorToken } = await createUserWithToken('mentor');

    const project = await Project.create({
      title: 'Escrow Project',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Approved - Awaiting Payment',
      paymentVerified: false,
      paymentStatus: 'paid',
      budget: '3000',
      payment: {
        status: 'Completed',
        escrowStatus: 'Held'
      }
    });

    const res = await request(app)
      .post(`/api/payment/confirm/${project._id}`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.project.status).toBe('Completed');
    expect(res.body.project.paymentStatus).toBe('confirmed');
    expect(res.body.project.payment.escrowStatus).toBe('Released');
  });

  test('Client cannot download files unless payment is verified', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const { user: mentor } = await createUserWithToken('mentor');

    const project = await Project.create({
      title: 'Download Guard',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Approved - Awaiting Payment',
      paymentStatus: 'pending',
      payment: {
        status: 'Pending',
        escrowStatus: 'Held'
      },
      submissions: [
        {
          submittedBy: mentor._id,
          submissionText: 'Files',
          submissionFiles: [
            {
              fileName: 'test.txt',
              storedFileName: 'test.txt',
              fileSize: 10,
              fileType: 'text/plain',
              filePath: '/uploads/test.txt',
              fileUrl: '/api/projects/test/download/test.txt'
            }
          ]
        }
      ]
    });

    const res = await request(app)
      .get(`/api/projects/${project._id}/download/test.txt`)
      .set('Authorization', `Bearer ${clientToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/payment confirmation is required/i);
  });

  test('Client can complete demo wallet payment without a real gateway', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const { user: mentor } = await createUserWithToken('mentor');

    const project = await Project.create({
      title: 'Demo Wallet',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Approved - Awaiting Payment',
      budget: '2000'
    });

    const res = await request(app)
      .post(`/api/payment/pay/${project._id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        paymentMethod: 'digital_wallet',
        billingEmail: 'client@test.local',
        paymentProvider: 'Demo Wallet',
        paymentReference: '03001234567'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.project.payment.paymentMethod).toBe('digital_wallet');
    expect(res.body.project.payment.provider).toBe('Demo Wallet');
    expect(res.body.project.payment.reference).toBe('03001234567');
  });

  test('Manual status changes cannot mark a project completed before payment is verified', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const { user: mentor } = await createUserWithToken('mentor');

    const project = await Project.create({
      title: 'Manual Complete Block',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Payment Confirmed',
      paymentStatus: 'pending'
    });

    const res = await request(app)
      .put(`/api/projects/${project._id}/status`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ status: 'Completed' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/paymentStatus must be confirmed/i);
  });

  test('Demo payment is rejected until the project is approved', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const project = await Project.create({
      title: 'Pending Approval',
      createdBy: client._id,
      status: 'Submitted',
      budget: '2000'
    });

    const res = await request(app)
      .post(`/api/payment/pay/${project._id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        paymentMethod: 'credit_card',
        billingEmail: 'client@test.local',
        cardLast4: '4242'
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/approved/i);
  });

  test('JazzCash callback verifies amount and transaction id before unlocking files', async () => {
    process.env.JAZZCASH_HASH_KEY = 'test_hash_key';
    process.env.JAZZCASH_MERCHANT_ID = 'test_merchant';

    const { user: client } = await createUserWithToken('client');
    const project = await Project.create({
      title: 'JazzCash Success',
      createdBy: client._id,
      status: 'Approved - Awaiting Payment',
      budget: '4500',
      payment: {
        status: 'Processing',
        paymentMethod: 'jazzcash_easypaisa',
        provider: 'JazzCash',
        transactionId: 'T123456789',
        amount: '4500',
        escrowStatus: 'Held'
      }
    });

    const payload = {
      pp_ResponseCode: '000',
      pp_ResponseMessage: 'Success',
      pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID,
      pp_TxnRefNo: 'T123456789',
      pp_Amount: '450000',
      pp_BillReference: `Project-${project._id}`,
      ppmpf_1: project._id.toString()
    };
    payload.pp_SecureHash = buildSecureHash(payload, process.env.JAZZCASH_HASH_KEY);

    const res = await request(app)
      .post('/api/projects/payments/jazzcash/return')
      .type('form')
      .send(payload);

    expect(res.status).toBe(303);
    expect(res.headers.location).toMatch(/payment=success/);

    const updatedProject = await Project.findById(project._id);
    expect(updatedProject.paymentVerified).toBe(false);
    expect(updatedProject.paymentStatus).toBe('paid');
    expect(updatedProject.status).toBe('Approved - Awaiting Payment');
    expect(updatedProject.payment.transactionId).toBe('T123456789');
    expect(updatedProject.paymentLogs.at(-1).status).toBe('success');
  });

  test('File access: mentor can download; client blocked until payment confirmed', async () => {
    const { user: client, token: clientToken } = await createUserWithToken('client');
    const { user: mentor, token: mentorToken } = await createUserWithToken('mentor');

    const storedFileName = `download-test-${Date.now()}.txt`;
    const fileAbsolutePath = path.join(env.uploadsDir, storedFileName);
    fs.writeFileSync(fileAbsolutePath, 'hello');

    const project = await Project.create({
      title: 'File Guard',
      createdBy: client._id,
      assignedMentors: [mentor._id],
      status: 'Approved - Awaiting Payment',
      paymentStatus: 'pending',
      submissions: [
        {
          submittedBy: mentor._id,
          submissionText: 'Files',
          submissionFiles: [
            {
              fileName: storedFileName,
              storedFileName,
              fileSize: 5,
              fileType: 'text/plain',
              filePath: fileAbsolutePath,
              fileUrl: ''
            }
          ]
        }
      ]
    });

    const fileId = project.submissions[0].submissionFiles[0]._id.toString();

    const mentorRes = await request(app)
      .get(`/api/files/${fileId}`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(mentorRes.status).toBe(200);

    const clientBlockedRes = await request(app)
      .get(`/api/files/${fileId}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(clientBlockedRes.status).toBe(403);
    expect(clientBlockedRes.body.message).toMatch(/payment confirmation is required/i);

    await Project.findByIdAndUpdate(project._id, { paymentStatus: 'confirmed', status: 'Completed' });

    const clientOkRes = await request(app)
      .get(`/api/files/${fileId}`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(clientOkRes.status).toBe(200);

    fs.unlinkSync(fileAbsolutePath);
  });

  test('JazzCash callback rejects a mismatched transaction id', async () => {
    process.env.JAZZCASH_HASH_KEY = 'test_hash_key';
    process.env.JAZZCASH_MERCHANT_ID = 'test_merchant';

    const { user: client } = await createUserWithToken('client');
    const project = await Project.create({
      title: 'JazzCash Failure',
      createdBy: client._id,
      status: 'Approved - Awaiting Payment',
      budget: '4500',
      payment: {
        status: 'Processing',
        paymentMethod: 'jazzcash_easypaisa',
        provider: 'JazzCash',
        transactionId: 'T111111111',
        amount: '4500',
        escrowStatus: 'Held'
      }
    });

    const payload = {
      pp_ResponseCode: '000',
      pp_ResponseMessage: 'Success',
      pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID,
      pp_TxnRefNo: 'T999999999',
      pp_Amount: '450000',
      pp_BillReference: `Project-${project._id}`,
      ppmpf_1: project._id.toString()
    };
    payload.pp_SecureHash = buildSecureHash(payload, process.env.JAZZCASH_HASH_KEY);

    const res = await request(app)
      .post('/api/projects/payments/jazzcash/return')
      .type('form')
      .send(payload);

    expect(res.status).toBe(303);
    expect(res.headers.location).toMatch(/payment=failed/);

    const updatedProject = await Project.findById(project._id);
    expect(updatedProject.paymentVerified).toBe(false);
    expect(updatedProject.paymentStatus).toBe('failed');
    expect(updatedProject.status).toBe('Approved - Awaiting Payment');
    expect(updatedProject.payment.failureReason).toMatch(/transaction id/i);
    expect(updatedProject.paymentLogs.at(-1).status).toBe('failed');
  });
});
