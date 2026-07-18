# Gym Application for Manager and Trainer
While the previous PRD version focuses on the trainee, this version propose the application usage from the perspective of the manager and trainer.

## Manager Pages
### Home
- The page is basically shows summaries
- It shows pending review trainer and trainee registration count
- It shows unallocated trainer count
- It shows pending review trainer assignment count
- It shows pending review trainer change request count
### Registration Management
- It shows trainer and trainee registrations
- Accept and reject button
### Trainer Allocation Management
- It shows new trainer request and change trainer request

## Trainer Pages
### Home
- The page is basically shows summaries
- It shows today's trainees progress summaries
### Schedule
- It shows monthly calendar
- A day consist of 24 slots, each slot represent an hour
- An occupied slot will have different color
- The Schedule page will show schedules only for the logged-in trainer
- Each schedule item shows which trainee will conduct the training and its menu
- The schedule item will go to the pop up menu details when clicked, same pop up as the plan item
- The availability and the schedule managed in the same page
- A trainer slot that is already booked by a trainee can't be booked by the other trainee and can't be set to unavailable by the trainer
### Trainee Management
- It shows trainess and its progresses
- The trainee progress will be shown in separate page and it is the same progress page as shown to the trainee, except it doesn't have any button
- The progress page shows trainer assessment history, including performance
  scores per exercise, assigned experience, prescribed sets and repetitions,
  and trainer notes. Submitted assessments are read-only
- Manual and AI plan construction are managed in a compact Plan management
  section inside each trainee's detail; there is no separate AI exercise-menu page
- The detail remains one page but is separated into Overview, Plan, and
  Performance tabs
- The Plan tab lets the trainer assign either the manual plan or a saved AI plan
  to that trainee

## Trainee Pages
### Home
- The page is basically shows summaries
- It shows current progress and target sessions
- It shows next training plan
### Plan
- The Plan page will shows overall training menu and its details
- It shows the manual or AI plan assigned by the trainer; the trainee cannot
  change the plan source
- It shows which trainer handle the trainee if already had one
- It shows book trainer button if haven't had one, or change trainer button if already had
- It shows whether the training is already done or not
- If already done, shows when
- The plan item will go to the pop up menu details when clicked
- The plan item has button to book a trainer slot
- Booking from a plan item carries that program into scheduling, so the trainee
  only chooses and confirms the trainer time and is not asked for the program again
### Schedule
- It shows monthly calendar as the trainer page does
- The Schedule page will show schedules related to the logged-in trainee and its training menu
- It shows target monthly sessions and its current progresses
- The calendar can be used to see trainer available slots. If scheduling starts
  directly from the calendar, the trainee chooses a plan menu for the slot
- The calendar only shows booked slot for the logged-in trainee, a booked slot for the others will shows as unavailable slot
- The calendar will show the same pop-up as the plan item page does if the booked slot clicked
### Progress
- It shows current progress
- It shows the same trainer assessment results available in trainer-side trainee
  management
- A check-in button to start exercise and require trainee to input his/her height and weight
- Finishing the final exercise marks the workout as awaiting trainer assessment;
  it does not check the trainee out
- Saving performance from the trainer page completes the session and checks the
  trainee out, keeping both portals synchronized

## Manager Goal
### Registration
- A page containing name and phone number
### Trainee and Trainer Management
- A manager can accept or reject trainee and trainer registration
- A manager can alocate a trainer for trainees if requested
- A manager can accept or reject trainer change request from the trainee and alocate a new trainer if accepted

## Trainer Goal
### Registration
- A page containing name and phone number
### Trainer Schedule
- A trainee can only be handled by a trainer at a time, but a trainer can handle multiple trainees
- A trainer must set availability time by clicking the slots


## Trainee Goal
### Registration
- Already stated in the PRD v1
### Trainee Schedule
- A trainee must request to the management team if he/she wanna change trainer
- A trainee can only book a trainer during its available time
