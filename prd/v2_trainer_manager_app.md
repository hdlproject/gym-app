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
- The Schedule page will show schedules only for the logged-in trainer
- Each schedule item shows which trainee will conduct the training and its menu
- The schedule item will go to the pop up menu details when clicked, same pop up as the plan item
### Trainee Management
- It shows trainess and its progresses
- The trainee progress will be shown in separate page and it is the same progress page as shown to the trainee, except it doesn't have any button

## Trainee Pages
### Home
- The page is basically shows summaries
- It shows progress summaries
### Plan
- The Plan page will shows overall training menu and its details
- It shows whether the training is already done or not
- If already done, shows when
- The plan item will go to the pop up menu details when clicked
### Schedule
- It shows monthly calendar
- The Schedule page will show schedules related to the logged-in trainee and its training menu
- It shows which trainer handle the trainee if already had one
- It shows book trainer button if haven't had one, or change trainer button if had
- It shows training purpose
- It shows target monthly sessions and its current progresses
### Progress
- It shows current progress
- A check-in button to start exercise and require trainee to input his/her height and weight
- A check-out button to finish the exercise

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
- A trainer must set availability time, if not set, the default available time for that day is a whole day


## Trainee Goal
### Registration
- Already stated in the PRD v1
### Trainee Schedule
- A trainee must request to the management team if he/she wanna change trainer
- A trainee can only book a trainer during its available time
