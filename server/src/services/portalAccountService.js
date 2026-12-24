import { StudentAccount } from '../models/StudentAccount.js';
import { buildDefaultPassword } from '../utils/defaultPassword.js';
import { normalizePhone } from '../utils/studentPortalSerializers.js';

/**
 * Gives a newly created student a portal login: user ID = phone number, password = the default
 * password (see utils/defaultPassword.js). Never throws: the student record must be saved even if
 * the login cannot be made, and the admin is told why.
 */
export async function createDefaultPortalAccount(student) {
  try {
    const phone = normalizePhone(student.phone);
    if (!phone) return { created: false, reason: 'The phone number is not a valid 10 digit number, so no login was created.' };

    const taken = await StudentAccount.exists({ $or: [{ student: student._id }, { phoneNormalized: phone }] });
    if (taken) return { created: false, reason: 'A student login already exists for this phone number.' };

    const password = buildDefaultPassword(student.name, phone);
    await StudentAccount.create({
      student: student._id,
      phoneNormalized: phone,
      password,
      status: 'Active',
      usingDefaultPassword: true
    });
    return { created: true, phone, password };
  } catch (error) {
    if (error?.code === 11000) return { created: false, reason: 'A student login already exists for this phone number.' };
    console.error('Could not create the default student login:', error?.message);
    return { created: false, reason: 'The student was saved, but the login could not be created. Create it from Student Course Access.' };
  }
}
