import React, { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';

import Instructors from './instructors';
import OnlineVolunteers from './online_volunteers';
import CampusVolunteers from './campus_volunteers';
import WikiEdStaff from './wiki_ed_staff';

import CampaignEditable from './campaign_editable.jsx';
import CampaignList from './campaign_list.jsx';
// import TagList from './tag_list.jsx';
// import TagEditable from './tag_editable';
import CourseTypeSelector from './course_type_selector.jsx';
// import SubmittedSelector from './submitted_selector.jsx';
import PrivacySelector from './privacy_selector.jsx';
// import WithdrawnSelector from './withdrawn_selector.jsx';
// import TimelineToggle from './timeline_toggle.jsx';
// import OnlineVolunteersToggle from './online_volunteers_toggle.jsx';
// import DisableStudentEmailsToggle from './disable_student_emails.jsx';
// import StayInSandboxToggle from './stay_in_sandbox_toggle';
// import NoSandboxesToggle from './no_sandboxes_toggle';
// import RetainAvailableArticlesToggle from './retain_available_articles_toggle';
// import WikiEditsToggle from './wiki_edits_toggle';
// import EditSettingsToggle from './edit_settings_toggle';
// import CourseLevelSelector from '../course_creator/course_level_selector';
// import CourseFormatSelector from '../course_creator/course_format_selector';
import selectStyles from '../../styles/select';
import WikiSelect from '../common/wiki_select.jsx';
import Modal from '../common/modal.jsx';
import NamespaceSelect from '../common/namespace_select.jsx';
import EditableRedux from '../high_order/editable_redux.jsx';
import TextInput from '../common/text_input.jsx';
import Notifications from '../common/notifications.jsx';
import DatePicker from '../common/date_picker.jsx';
import WIKI_OPTIONS from '../../utils/wiki_options';
import CourseUtils from '../../utils/course_utils.js';
import CourseDateUtils from '../../utils/course_date_utils.js';
import AcademicSystem from '../common/academic_system.jsx';

const POLL_INTERVAL = 60000;
const MAX_UPDATE_COUNT = 60 * 12;

function Details(props) {
  const [updateCount, setUpdateCount] = useState(0);
  const intervalRef = useRef(null);

  // ===== helpers =====
  const canRename = useCallback(() => {
    if (!props.editable) return false;
    if (props.current_user?.admin) return true;
    if (Features.wikiEd) return false;
    return true;
  }, [props.editable, props.current_user?.admin]);

  // const updateDetails = useCallback((key, value) => {
  //   const updatedCourse = { ...props.course, [key]: value };
  //   props.updateCourse(updatedCourse);
  // }, [props.course, props.updateCourse]);

  const updateSlugPart = useCallback((key, value) => {
    const updatedCourse = { ...props.course, [key]: value };
    updatedCourse.slug = CourseUtils.generateTempId(updatedCourse);
    props.updateCourse(updatedCourse);
  }, [props.course, props.updateCourse]);

  const updateCourseDates = useCallback((key, value) => {
    const updatedCourse = CourseDateUtils.updateCourseDates(props.course, key, value);
    props.updateCourse(updatedCourse);
  }, [props.course, props.updateCourse]);

  const handleWikiChange = useCallback((wiki) => {
    const home_wiki = wiki.value;
    const { id, ...prev_wiki } = props.course.home_wiki;
    const wikis = CourseUtils.normalizeWikis([...props.course.wikis], home_wiki, prev_wiki);
    props.updateCourse({ ...props.course, wikis, home_wiki });
  }, [props.course, props.updateCourse]);

  const handleMultiWikiChange = useCallback((wikis) => {
    const normalized = CourseUtils.normalizeWikis(
      wikis.map(w => w.value),
      {
        language: props.course.home_wiki.language || 'www',
        project: props.course.home_wiki.project
      }
    );
    props.updateCourse({ ...props.course, wikis: normalized });
  }, [props.course, props.updateCourse]);

  const handleNamespaceChange = useCallback((namespaces) => {
    props.updateCourse({ ...props.course, namespaces });
  }, [props.course, props.updateCourse]);

  // ===== polling =====
  const refetchIfNeeded = useCallback(() => {
    if (document.hidden || updateCount > MAX_UPDATE_COUNT) return;
    if (!props.editable) {
      props.refetchCourse(props.course.slug);
      setUpdateCount(c => c + 1);
    }
  }, [props.editable, props.course.slug, updateCount, props.refetchCourse]);

  useEffect(() => {
    intervalRef.current = setInterval(refetchIfNeeded, POLL_INTERVAL);
    return () => clearInterval(intervalRef.current);
  }, [refetchIfNeeded]);

  // ===== render logic =====
  const canRenameFlag = canRename();
  const isClassroomProgramType = props.course.type === 'ClassroomProgramCourse';
  // const timelineDatesDiffer =
  //   props.course.start !== props.course.timeline_start
  //   || props.course.end !== props.course.timeline_end;
  const eventSync = props.course.flags.event_sync;
  let campus;
  let staff;
  let online;
  let eventSyncTooltip;
  if (Features.wikiEd) {
    staff = <WikiEdStaff {...props} />;
    campus = <CampusVolunteers {...props} />;
  }
  if (Features.wikiEd || props.course.online_volunteers_enabled) {
    online = <OnlineVolunteers {...props} />;
  }
  if (eventSync && canRenameFlag) {
    eventSyncTooltip = (
      <div className="tooltip-trigger">
        <img src="/assets/images/info.svg" alt="tooltip" />
        <div className="tooltip large dark">
          <p>{I18n.t('courses.event_sync')}</p>
        </div>
      </div>
    );
  }

  // ===== JSX principal =====
  const dateProps = CourseDateUtils.dateProps(props.course);
  const home_wiki = {
    language: props.course.home_wiki.language,
    project: props.course.home_wiki.project
  };

  const shared = (
    <div className="module course-details">
      <div className="section-header">
        <h3>{I18n.t('application.details')}</h3>
        {props.controls()}
      </div>
      <div className="module__data extra-line-height">
        <Instructors {...props} />
        <div className="details-form">
          <div className="group-left">
            {online}
            {campus}
            {staff}
            <div><p className="red">{props.firstErrorMessage}</p></div>

            <TextInput
              id="school-input"
              onChange={updateSlugPart}
              value={props.course.school}
              value_key="school"
              validation={CourseUtils.courseSlugRegex()}
              editable={!eventSync && canRenameFlag}
              type="text"
              label={CourseUtils.i18n('school', props.course.string_prefix)}
              required
            />
            {eventSyncTooltip}

            <TextInput
              id="title-input"
              onChange={updateSlugPart}
              value={props.course.title}
              value_key="title"
              validation={CourseUtils.courseSlugRegex()}
              editable={!eventSync && canRenameFlag}
              type="text"
              label={CourseUtils.i18n('title', props.course.string_prefix)}
              required
            />
            <TextInput
              id="term-input"
              onChange={updateSlugPart}
              value={props.course.term}
              value_key="term"
              validation={CourseUtils.courseSlugRegex()}
              editable={!eventSync && canRenameFlag}
              type="text"
              label={CourseUtils.i18n('term', props.course.string_prefix)}
            />

            {isClassroomProgramType && canRenameFlag && (
              <div className="form-group academic_system">
                <span className="text-input-component__label">
                  <strong>{I18n.t('courses.school_system')}:</strong>
                  <AcademicSystem
                    value={props.course.academic_system}
                    updateCourseProps={props.updateCourse}
                  />
                </span>
              </div>
            )}

            <WikiSelect
              id="home_wiki"
              label={I18n.t('courses.home_wiki')}
              wikis={[home_wiki]}
              readOnly={!props.editable}
              onChange={handleWikiChange}
              options={WIKI_OPTIONS}
              multi={false}
              styles={{ ...selectStyles, singleValue: null }}
            />

            <WikiSelect
              id="multi_wiki"
              label={I18n.t('courses.multi_wiki')}
              wikis={props.course.wikis}
              homeWiki={home_wiki}
              readOnly={!props.editable}
              options={WIKI_OPTIONS}
              onChange={handleMultiWikiChange}
              multi
              styles={{ ...selectStyles, singleValue: null }}
            />

            <NamespaceSelect
              wikis={props.course.wikis}
              namespaces={props.course.namespaces}
              onChange={handleNamespaceChange}
              readOnly={!props.editable}
              styles={{ ...selectStyles, singleValue: null }}
            />

            <DatePicker
              onChange={updateCourseDates}
              value={props.course.start}
              value_key="start"
              validation={CourseDateUtils.isDateValid}
              editable={props.editable}
              label={CourseUtils.i18n('start', props.course.string_prefix)}
              showTime={props.course.use_start_and_end_times}
              required
            />
            <DatePicker
              onChange={updateCourseDates}
              value={props.course.end}
              value_key="end"
              editable={props.editable}
              validation={CourseDateUtils.isDateValid}
              label={CourseUtils.i18n('end', props.course.string_prefix)}
              date_props={dateProps.end}
              enabled={Boolean(props.course.start)}
              showTime={props.course.use_start_and_end_times}
              required
            />
          </div>

          <div className="group-right">
            <DatePicker
              onChange={updateCourseDates}
              value={props.course.timeline_start}
              value_key="timeline_start"
              editable={props.editable}
              validation={CourseDateUtils.isDateValid}
              label={CourseUtils.i18n('assignment_start', props.course.string_prefix)}
              date_props={dateProps.timeline_start}
              showTime={props.course.use_start_and_end_times}
              required
            />
            <DatePicker
              onChange={updateCourseDates}
              value={props.course.timeline_end}
              value_key="timeline_end"
              editable={props.editable}
              validation={CourseDateUtils.isDateValid}
              label={CourseUtils.i18n('assignment_end', props.course.string_prefix)}
              date_props={dateProps.timeline_end}
              showTime={props.course.use_start_and_end_times}
              required
            />

            <CourseTypeSelector
              course={props.course}
              editable={props.editable}
              updateCourse={props.updateCourse}
            />
            <PrivacySelector
              course={props.course}
              editable={props.editable}
              updateCourse={props.updateCourse}
            />
          </div>
        </div>
        <span className="campaigns" id="course_campaigns">
          <CampaignList {...props} />
          {canRenameFlag && <CampaignEditable {...props} show={props.editable} />}
        </span>
      </div>
    </div>
  );

  // ===== return principal =====
  if (!props.editable) return <div>{shared}</div>;

  return (
    <div className="modal-course-details">
      <Modal>
        <Notifications />
        {shared}
      </Modal>
    </div>
  );
}

Details.displayName = 'Details';
Details.propTypes = {
  course: PropTypes.object,
  current_user: PropTypes.object,
  campaigns: PropTypes.array,
  controls: PropTypes.func,
  editable: PropTypes.bool,
  updateCourse: PropTypes.func.isRequired,
  refetchCourse: PropTypes.func.isRequired,
  firstErrorMessage: PropTypes.string
};

export default EditableRedux(Details, I18n.t('editable.edit_details'));
