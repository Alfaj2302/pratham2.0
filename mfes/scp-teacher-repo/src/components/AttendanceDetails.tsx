import { attendanceStatusList } from '@/services/AttendanceService';
import { shortDateFormat } from '@/utils/helper';
import { AttendanceStatusListProps, DropoutMember } from '@/utils/Interfaces';
import { Status, cohortPrivileges } from '@/utils/app.constant';
import { AttendanceAPILimit } from '../../app.config';

export const fetchAttendanceDetails = async (
  nameUserIdArray: any[],
  selectedDate: any,
  contextId: string,
  onAttendanceDataUpdate: (data: {
    cohortMemberList: any[];
    presentCount: number;
    absentCount: number;
    numberOfCohortMembers: number;
    dropoutMemberList: any[];
    dropoutCount: number;
    bulkStatus: string;
  }) => void,
  options?: { context: 'cohort' | 'event' }
) => {
  let cohortMemberList: Array<{}> = [];
  let presentCount = 0;
  let absentCount = 0;
  let numberOfCohortMembers = 0;
  let dropoutMemberList: Array<DropoutMember> = [];
  let dropoutCount = 0;
  let bulkAttendanceStatus = '';

  const updateBulkAttendanceStatus = (arr: any[]) => {
    const isAllPresent = arr.every((user: any) => user.attendance === 'present');
    const isAllAbsent = arr.every((user: any) => user.attendance === 'absent');
    bulkAttendanceStatus = isAllPresent ? 'present' : isAllAbsent ? 'absent' : '';
  };

  const getPresentCount = (newArray: { attendance: string }[]) => {
    return newArray.filter((user) => user.attendance === 'present').length;
  };

  const getAbsentCount = (newArray: { attendance: string }[]) => {
    return newArray.filter((user) => user.attendance === 'absent').length;
  };

  if (nameUserIdArray && selectedDate) {
    const formatSelectedDate = shortDateFormat(new Date(selectedDate));
    // session list only: ask for the learners on screen, so the page size matches the list (PS-7700)
    const isSessionList = options?.context === 'event';
    const userIds = isSessionList
      ? nameUserIdArray
          .map((user) => user?.userId)
          .filter((userId: string) => Boolean(userId))
      : [];

    const attendanceStatusData: AttendanceStatusListProps = {
      limit: userIds.length || AttendanceAPILimit,
      // exact userIds come back in one page, so there is nothing to page through
      ...(isSessionList ? {} : { page: 0 }),
      filters: {
        fromDate: formatSelectedDate,
        toDate: formatSelectedDate,
        contextId,
        scope: cohortPrivileges.STUDENT,
        ...(userIds.length > 0 && { userId: userIds }),
        ...(options?.context && { context: options.context }),
      },
    };

    const res = await attendanceStatusList(attendanceStatusData);
    const response = res?.data?.attendanceList;

    if (nameUserIdArray && response) {
      const getUserAttendanceStatus = (
        nameUserIdArray: any[],
        response: any[]
      ) => {
        const userAttendanceArray: { userId: any; attendance: any }[] = [];

        nameUserIdArray.forEach((user) => {
          const userId = user.userId;
          const attendance = response.find((status) => status.userId === userId);
          userAttendanceArray.push({
            userId,
            attendance: attendance?.attendance || '',
          });
        });
        return userAttendanceArray;
      };

      const userAttendanceArray = getUserAttendanceStatus(nameUserIdArray, response);

      const mergeArrays = (
        nameUserIdArray: {
          userName: any; userId: string; name: string; memberStatus: string, updatedAt: string | number | Date  
}[],
        userAttendanceArray: { userId: string; attendance: string }[]
      ) => {
        const newArray = nameUserIdArray.map((user) => {
          const attendanceEntry = userAttendanceArray.find(
            (entry) => entry.userId === user.userId
          );
          return {
            userId: user.userId,
            name: user.name,
            memberStatus: user.memberStatus,
            attendance: attendanceEntry?.attendance || '',
            updatedAt: user.updatedAt,
            userName: user.userName,
          };
        });

        if (newArray.length !== 0) {
          numberOfCohortMembers = newArray.filter(member => member.memberStatus === Status.ACTIVE || member.attendance !== '' ||
            (member.memberStatus === Status.DROPOUT && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
            (member.memberStatus === "reassigned" && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
            (member.memberStatus === Status.ARCHIVED && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))).length;
          cohortMemberList = newArray;
          presentCount = getPresentCount(newArray);
          absentCount = getAbsentCount(newArray);

          const hasDropout = newArray.some((user) => user.memberStatus === Status.DROPOUT);
          if (hasDropout) {
            cohortMemberList = newArray.filter((user) => user.memberStatus === Status.ACTIVE ||
            (user.memberStatus === Status.DROPOUT && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
            (user.memberStatus === "reassigned" && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
            (user.memberStatus === Status.ARCHIVED && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate))));
            dropoutMemberList = newArray.filter((user) => user.memberStatus === Status.DROPOUT && shortDateFormat(new Date(user.updatedAt)) <= shortDateFormat(new Date(selectedDate)));
            dropoutCount = dropoutMemberList.length;
          }
        } else {
          cohortMemberList = nameUserIdArray.filter((user) => user.memberStatus === Status.ACTIVE ||
          (user.memberStatus === "reassigned" && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
          (user.memberStatus === Status.DROPOUT && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
          (user.memberStatus === Status.ARCHIVED && shortDateFormat(new Date(user.updatedAt)) > shortDateFormat(new Date(selectedDate))));
          dropoutMemberList = nameUserIdArray.filter((user) => user.memberStatus === Status.DROPOUT && shortDateFormat(new Date(user.updatedAt)) <= shortDateFormat(new Date(selectedDate)));
          numberOfCohortMembers = nameUserIdArray.filter(member => member.memberStatus === Status.ACTIVE || (member.memberStatus === Status.DROPOUT && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
          (member.memberStatus === "reassigned" && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))||
          (member.memberStatus === Status.ARCHIVED && shortDateFormat(new Date(member.updatedAt)) > shortDateFormat(new Date(selectedDate)))).length;
        }

        updateBulkAttendanceStatus(newArray);
        return newArray;
      };

      mergeArrays(nameUserIdArray, userAttendanceArray);
    }
  }

  onAttendanceDataUpdate({
    cohortMemberList,
    presentCount,
    absentCount,
    numberOfCohortMembers,
    dropoutMemberList,
    dropoutCount,
    bulkStatus: bulkAttendanceStatus,
  });
};
