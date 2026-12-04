# A5
## Authors
Names: [student names here]

Emails: [student emails here]

Note: the README template uses the word "app" to mean the "website" OR "mobile app" you build for this project.

## Coordinate data

Search uses a dated snapshot of Sun-centered J2000 equatorial X, Y, and Z positions. Enter coordinates in AU or km and press Enter or click Search. Changing units converts the coordinates already entered. Distances appear in km and AU. The app shows the time and source for each object. The bundled positions of Jupiter, Saturn, the five dwarf planets, and the four moons of Jupiter and Saturn come from [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/). The remaining natural-body positions come from [Astronomy Engine](https://github.com/cosinekitty/astronomy), and the spacecraft orbits come from [CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php).

Search includes the [eight planets](https://science.nasa.gov/solar-system/planets/), [five dwarf planets](https://science.nasa.gov/dwarf-planets/), and the moons listed under Earth, Jupiter, and Saturn. Random spacecraft picks a coordinate near the ISS, Hubble Space Telescope, Tiangong Space Station, or Terra. Each spacecraft detail page shows the CelesTrak catalog name, NORAD number, orbital period, inclination, and the time of the orbital elements. The Mercury, Uranus, Neptune, dwarf planet, Jupiter and Saturn moon, Hubble, Tiangong, and Terra images are AI-generated illustrations.

After `npm install`, run `npm run update:ephemeris` with internet access. This uses [IMCCE Miriade](https://ssp.imcce.fr/webservices/miriade/api/ephemcc/) for coordinates originally supplied by Astronomy Engine, Horizons for its listed objects, and CelesTrak for the four spacecraft. All three services are accessible without API keys. The refresh defaults to the epoch of the latest ISS orbit. To choose a UTC time, pass it after `--`. It must be within two days of each spacecraft's orbit epoch.

The updater estimates spacecraft positions using [satellite.js](https://github.com/shashwatak/satellite-js), rotates them into the J2000 frame, and adds them to Earth's position at the same time. The saved snapshot is replaced only after all positions are available. Run `npm run build` to include the updated data in an offline build.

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


