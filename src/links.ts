import { Linking } from 'react-native';

/** The live pages; the files are in /public and go out with `firebase deploy --only hosting`. */
export const PAGES = {
  privacy: 'https://bubblixy-985d3.web.app/privacy',
  terms: 'https://bubblixy-985d3.web.app/terms',
};

export const openPage = (page: keyof typeof PAGES) =>
  Linking.openURL(PAGES[page]).catch(e => console.warn('Could not open the page', e));
