dept_tr_list = window.frames[2].document.querySelectorAll('table')[1].querySelectorAll('tbody tr');

course_list = [];

dept_tr_list.forEach(tr => {
	tds = tr.querySelectorAll('td');
	if(tds.length != 13){return};
	a_link = tds[2].querySelector('a')

	course_list.push({
		"serial_no": tds[0].innerText,
		"type": tds[1].innerText,
		"code": a_link.innerText,
		"link": a_link.href,
		"name": tds[3].innerText,
		"course_type": tds[4].innerText,
		"instructor": tds[6].innerText,
		"slot": tds[8].innerText
	});
})

JSON.stringify(course_list)