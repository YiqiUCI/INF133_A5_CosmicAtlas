# A5
## Authors
Names: [student names here]

Emails: [student emails here]

Note: the README template uses the word "app" to mean the "website" OR "mobile app" you build for this project.

## Coordinate data

Search and Random use a dated snapshot of Sun-centered J2000 equatorial X, Y, and Z positions in astronomical units. The app shows the time and the source used for each object. The initial offline snapshot was generated from [Astronomy Engine](https://github.com/cosinekitty/astronomy) and [CelesTrak orbital elements](https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE).

After `npm install`, run `npm run update:ephemeris` with internet access. This uses [IMCCE Miriade](https://ssp.imcce.fr/webservices/miriade/api/ephemcc/) for the planets and Moon, and [CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php) for the ISS. Both are accessible without API keys. The refresh defaults to the timestamp of the latest ISS orbit. You can pass a UTC time after `--` within two days of that orbit to limit propagation error.

The updater estimates the ISS position using [satellite.js](https://github.com/shashwatak/satellite-js), rotates it into the J2000 frame, and adds it to Earth's position at the same time. The saved snapshot is replaced only after all positions are available. Run `npm run build` to include the updated data in an offline build.

## Project Basics
1. What framework(s) did you use?



2. How can we run your app? Let us know any packages that need to be installed, what folder to start in, and either what file to open or what command(s) to run.



3. How long, in hours, did it take you to complete this assignment?



4. What online resources did you consult when completing this assignment? List specific URLs, and cite example queries given to any AI tools.



5. What classmates or other individuals did you consult as part of this assignment? What did you discuss?



## Requirements
### Overall
6. How many assignment points do you believe you completed (replace the *'s with your numbers)?

*/10
- */1 Styling
- */1 Re-used Component
- */1 Multiple pages
- */2 Interactivity
- */3 Advanced feature
- */2 Use of design/ accessibility principle (1 base + 1 bonus)
- */2 Overall compelling submission (1 base + 1 bonus)

### Part 1: Styling
7. In a couple of sentences, describe what **styling** you applied to your app to differentiate it from your framework's default components. Make sure to point out your colors, font, and other CSS property.



### Part 2: Basic features
In a couple of sentences each, describe your app's ...

8. re-usable components.



9. pages.



10. interactive feature(s).



### Part 3: Advanced feature
11. What advanced feature did your app implement? In **about a paragraph**, describe the feature, making sure to justify how it meaningfully impacts the user experience.



### Part 4: Design & accessibility
12. In about a paragraph, describe the design or accessibility principle that your app demonstrates, making sure to justify both **WHY that principle mattered** to prioritize for your app specifically, and HOW that principle is demonstrated in your app's functionality.


