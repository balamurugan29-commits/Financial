import * as reportService from '../services/reportService.js';
import * as userService from '../services/userService.js';

export async function exportCsv(req, res, next) {
  try {
    const csv = await reportService.generateCsvReport(req.userId, req.query);
    const filename = `finpulse-report-${new Date().toISOString().split('T')[0]}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}

export async function exportPdf(req, res, next) {
  try {
    const pdfBuffer = await reportService.generatePdfReport(req.userId, req.query);
    const filename = `finpulse-report-${new Date().toISOString().split('T')[0]}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    const user = await userService.getUserProfile(req.userId);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const result = await userService.updateUserProfile(req.userId, req.body);
    res.status(200).json({
      success: true,
      message: result.emailVerificationPending
        ? 'Profile updated. Please verify your new email address.'
        : 'Profile updated successfully',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const user = await userService.verifyPendingEmail(req.userId, req.body.token);
    res.status(200).json({
      success: true,
      message: 'Email address verified and updated',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    await userService.changeUserPassword(req.userId, req.body);
    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function getNotifications(req, res, next) {
  try {
    const notifications = await userService.listUserNotifications(req.userId);
    res.status(200).json({ success: true, data: { notifications } });
  } catch (err) {
    next(err);
  }
}

export async function readNotification(req, res, next) {
  try {
    const notification = await userService.markNotificationRead(
      req.userId,
      req.params.id
    );
    res.status(200).json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
}
